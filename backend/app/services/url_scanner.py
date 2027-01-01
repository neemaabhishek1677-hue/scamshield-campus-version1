"""URL reputation heuristics with guarded, bounded public-host checks."""

from __future__ import annotations

import ipaddress
import re
import socket
from urllib.parse import urljoin, urlsplit

import requests
import urllib3

from app.config import (
    BRAND_DOMAINS,
    DNS_TIMEOUT_SECONDS,
    SUSPICIOUS_TLDS,
    URL_MAX_REDIRECTS,
    URL_REQUEST_TIMEOUT_SECONDS,
    URL_SHORTENERS,
    WHOIS_TIMEOUT_SECONDS,
)
from app.schemas import Analysis, Finding


def _distance(left: str, right: str) -> int:
    previous = list(range(len(right) + 1))
    for row, left_char in enumerate(left, start=1):
        current = [row]
        for column, right_char in enumerate(right, start=1):
            current.append(min(current[-1] + 1, previous[column] + 1, previous[column - 1] + (left_char != right_char)))
        previous = current
    return previous[-1]


def _resolve_public(host: str) -> tuple[bool, list[str]]:
    try:
        import dns.resolver

        addresses: list[str] = []
        for record_type in ("A", "AAAA"):
            try:
                answer = dns.resolver.resolve(host, record_type, lifetime=DNS_TIMEOUT_SECONDS)
                addresses.extend(record.to_text() for record in answer)
            except Exception:
                continue
    except ImportError:
        try:
            addresses = list({item[4][0] for item in socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)})
        except OSError:
            addresses = []
    if not addresses:
        return False, []
    try:
        return all(ipaddress.ip_address(address).is_global for address in addresses), addresses
    except ValueError:
        return False, addresses


def _domain_age_days(domain: str) -> int | None:
    try:
        import whois

        result = whois.whois(domain, timeout=WHOIS_TIMEOUT_SECONDS)
        created = result.creation_date
        if isinstance(created, list):
            created = min((item for item in created if item is not None), default=None)
        if created is None:
            return None
        from datetime import datetime, timezone

        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        return max(0, (datetime.now(timezone.utc) - created).days)
    except Exception:
        return None


def _host_is_local(host: str) -> bool:
    try:
        return not ipaddress.ip_address(host).is_global
    except ValueError:
        return host.lower() in {"localhost"} or host.lower().endswith((".local", ".internal", ".localhost"))


def _safe_head(url: str, host: str, addresses: list[str]) -> object:
    parts = urlsplit(url)
    port = parts.port or (443 if parts.scheme == "https" else 80)
    if port not in {80, 443}:
        raise ValueError("non-standard destination port")
    path = parts.path or "/"
    if parts.query:
        path += "?" + parts.query
    host_header = host if parts.port is None else f"{host}:{port}"
    pool_type = urllib3.HTTPSConnectionPool if parts.scheme == "https" else urllib3.HTTPConnectionPool
    connection = pool_type(
        addresses[0],
        port=port,
        timeout=URL_REQUEST_TIMEOUT_SECONDS,
        retries=False,
        **({"assert_hostname": host, "server_hostname": host} if parts.scheme == "https" else {}),
    )
    try:
        return connection.request(
            "HEAD",
            path,
            headers={"Host": host_header, "User-Agent": "ScamShieldCampus/1.0"},
            redirect=False,
            retries=False,
        )
    finally:
        connection.close()


def scan_url(raw_url: str) -> Analysis:
    findings: list[Finding] = []
    candidate = raw_url.strip()
    if "://" not in candidate:
        candidate = "https://" + candidate
    try:
        parsed = urlsplit(candidate)
        host = (parsed.hostname or "").encode("idna").decode("ascii").lower().rstrip(".")
        if parsed.scheme not in {"http", "https"} or not host or parsed.username or parsed.password:
            raise ValueError("unsupported or malformed URL")
    except (ValueError, UnicodeError):
        return Analysis(
            target="Invalid URL",
            findings=[Finding(code="INVALID_URL", severity="MEDIUM", title="URL could not be parsed", evidence=raw_url[:300], explanation="Enter a complete web address without embedded username or password information.", points=35)],
        )

    labels = host.split(".")
    is_ip_address = False
    try:
        ipaddress.ip_address(host)
        is_ip_address = True
    except ValueError:
        pass
    registered_domain = ".".join(labels[-2:]) if len(labels) >= 2 else host
    domain_label = labels[-2] if len(labels) >= 2 else labels[0]
    if parsed.scheme != "https":
        findings.append(Finding(code="NO_HTTPS", severity="MEDIUM", title="Connection is not encrypted", evidence=f"scheme={parsed.scheme}", explanation="An unencrypted connection can expose sign-in details and makes impersonation easier.", points=18))

    if registered_domain in URL_SHORTENERS:
        findings.append(Finding(code="URL_SHORTENER", severity="MEDIUM", title="Shortened link hides its destination", evidence=registered_domain, explanation="A shortened link conceals the final site, making a fake internship or payment page harder to spot.", points=22))

    tld = labels[-1] if labels else ""
    if tld in SUSPICIOUS_TLDS:
        findings.append(Finding(code="SUSPICIOUS_TLD", severity="MEDIUM", title="Uncommon high-abuse domain ending", evidence=f".{tld}", explanation="Scam campaigns often use disposable or less familiar domain endings; this alone does not prove fraud.", points=15))

    try:
        ipaddress.ip_address(host)
        findings.append(Finding(code="IP_ADDRESS_URL", severity="HIGH", title="Link uses a raw IP address", evidence=host, explanation="A raw IP address hides the organization identity normally visible in a domain and is unusual for a genuine campus or employer portal.", legit_contrast="An organization normally publishes application and payment pages under its verifiable official domain.", points=30))
    except ValueError:
        pass
    if any(label.startswith("xn--") for label in labels):
        findings.append(Finding(code="PUNYCODE_DOMAIN", severity="HIGH", title="Internationalized domain uses punycode", evidence=host, explanation="Punycode can make visually similar characters appear to impersonate a trusted campus, employer, or bank domain.", legit_contrast="Check the exact official ASCII domain from a trusted source instead of relying on how a link looks in a message.", points=28))

    brand_tokens = [token for token in re.split(r"[-0-9]+", domain_label) if token]
    for token in brand_tokens:
        for brand in BRAND_DOMAINS:
            distance = _distance(token, brand)
            if 0 < distance <= (1 if len(brand) < 6 else 2) and len(token) >= 4:
                findings.append(Finding(code="LOOKALIKE_DOMAIN", severity="HIGH", title=f"Possible {brand.upper()} lookalike domain", evidence=host, explanation=f"The domain label contains a token resembling {brand} but is not an exact match, a common way to impersonate trusted portals or financial brands.", points=38))
                break
        if any(finding.code == "LOOKALIKE_DOMAIN" for finding in findings):
            break

    host_is_public = False
    try:
        parsed_ip = ipaddress.ip_address(host)
        host_is_public = parsed_ip.is_global
        addresses = [host] if host_is_public else []
    except ValueError:
        addresses = []
    if _host_is_local(host):
        findings.append(Finding(code="LOCAL_TARGET_BLOCKED", severity="HIGH", title="Private or local destination was not contacted", evidence=host, explanation="The scanner blocks requests to local and private network destinations to prevent unsafe server-side requests.", points=25))
    elif not host_is_public:
        host_is_public, _addresses = _resolve_public(host)
        addresses = _addresses
        if not host_is_public:
            findings.append(Finding(code="DNS_UNAVAILABLE", severity="LOW", title="Destination could not be safely resolved", evidence=host, explanation="The scanner could not confirm a public address, so it skipped active network checks.", points=5))

    if host_is_public:
        current = candidate
        redirect_count = 0
        for _ in range(max(1, URL_MAX_REDIRECTS + 1)):
            try:
                current_parts = urlsplit(current)
                current_host = (current_parts.hostname or "").encode("idna").decode("ascii").lower().rstrip(".")
                if current_parts.scheme not in {"http", "https"} or not current_host or current_parts.username or current_parts.password:
                    break
                if current_parts.port not in {None, 80, 443}:
                    findings.append(Finding(code="NONSTANDARD_PORT", severity="MEDIUM", title="Non-standard web port was not contacted", evidence=f"port={current_parts.port}", explanation="The scanner limits active checks to standard HTTP and HTTPS ports to avoid connecting to unrelated services.", points=15))
                    break
                try:
                    current_ip = ipaddress.ip_address(current_host)
                    public = current_ip.is_global
                    current_addresses = [current_host] if public else []
                except ValueError:
                    public, current_addresses = _resolve_public(current_host)
                if not public:
                    findings.append(Finding(code="REDIRECT_TO_PRIVATE_TARGET", severity="HIGH", title="Unsafe redirect destination blocked", evidence=current_host, explanation="A redirect pointed to a non-public or unresolved host and was not followed.", points=30))
                    break
                response = _safe_head(current, current_host, current_addresses)
                if response.is_redirect or response.is_permanent_redirect:
                    location = response.headers.get("Location")
                    if not location:
                        break
                    redirect_count += 1
                    if redirect_count > URL_MAX_REDIRECTS:
                        findings.append(Finding(code="REDIRECT_DEPTH", severity="HIGH", title="Redirect chain is unusually deep", evidence=f"redirects>{URL_MAX_REDIRECTS}", explanation="Long redirect chains hide the real destination and are common in phishing campaigns.", points=28))
                        break
                    current = urljoin(current, location)
                    continue
                break
            except (requests.exceptions.SSLError, urllib3.exceptions.SSLError):
                findings.append(Finding(code="TLS_CERTIFICATE_ERROR", severity="HIGH", title="TLS certificate could not be verified", evidence=current_parts.hostname or host, explanation="The site's certificate could not be verified, so it may be misconfigured or impersonating another site.", points=32))
                break
            except requests.RequestException:
                break
            except (ValueError, UnicodeError):
                break
        if redirect_count >= 3 and not any(item.code == "REDIRECT_DEPTH" for item in findings):
            findings.append(Finding(code="MULTI_REDIRECT", severity="MEDIUM", title="Multiple redirects observed", evidence=f"redirects={redirect_count}", explanation="Several redirects obscure the destination and deserve extra scrutiny.", points=18))

        if not is_ip_address:
            age_days = _domain_age_days(registered_domain)
            if age_days is not None and age_days < 180:
                findings.append(Finding(code="NEW_DOMAIN", severity="MEDIUM", title="Recently registered domain", evidence=f"domain_age_days={age_days}", explanation="A very new domain has less reputation history and is more suspicious for a job or payment offer.", points=22))

    highlighted = f"[[FLAG]]{raw_url.strip()}[[/FLAG]]" if findings else raw_url.strip()
    return Analysis(target=host, findings=findings, highlighted_text=highlighted)