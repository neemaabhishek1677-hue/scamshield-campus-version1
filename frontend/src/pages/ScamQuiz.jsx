import { useEffect, useState } from 'react'
import { ArrowRight, Check, Clock3, LoaderCircle, RotateCcw, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { getQuiz, submitQuizAnswer } from '../lib/api.js'

export default function ScamQuiz() {
  const [scenarios, setScenarios] = useState([])
  const [duration, setDuration] = useState(60)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [started, setStarted] = useState(false)
  const [finished, setFinished] = useState(false)
  const [index, setIndex] = useState(0)
  const [remaining, setRemaining] = useState(60)
  const [score, setScore] = useState(0)
  const [answered, setAnswered] = useState(null)
  const [answerLoading, setAnswerLoading] = useState(false)

  async function loadQuiz() {
    setLoading(true)
    setError('')
    try {
      const result = await getQuiz()
      setScenarios(result.scenarios || [])
      setDuration(result.duration_seconds || 60)
      setRemaining(result.duration_seconds || 60)
    } catch (loadError) {
      setError(loadError.message || 'Quiz scenarios could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadQuiz() }, [])
  useEffect(() => {
    if (!started || finished) return undefined
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [started, finished])
  useEffect(() => {
    if (started && remaining === 0) setFinished(true)
  }, [remaining, started])

  async function chooseAnswer(answer) {
    if (answered || answerLoading || !scenarios[index]) return
    setAnswerLoading(true)
    try {
      const feedback = await submitQuizAnswer(scenarios[index].id, answer)
      setAnswered(feedback)
      if (feedback.correct) setScore((value) => value + 1)
    } catch (answerError) {
      setError(answerError.message || 'Your answer could not be checked.')
    } finally {
      setAnswerLoading(false)
    }
  }

  function advance() {
    if (index + 1 >= scenarios.length) setFinished(true)
    else { setIndex((value) => value + 1); setAnswered(null) }
  }

  function restart() {
    setStarted(false)
    setFinished(false)
    setIndex(0)
    setScore(0)
    setAnswered(null)
    setRemaining(duration)
    setError('')
  }

  const scenario = scenarios[index]
  const timeLabel = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`

  return (
    <div className="page-enter">
      <header className="page-heading"><div><div className="eyebrow-line"><span className="live-dot" /> CAMPUS SAFETY DRILL</div><h1>Spot the Scam</h1><p>Six student-life scenarios. Choose the safest call and see why.</p></div><div className={`quiz-clock ${remaining < 16 && started && !finished ? 'clock-warning' : ''}`}><Clock3 size={16} /><b>{timeLabel}</b><span>TIME</span></div></header>
      {error && <div className="inline-alert alert-error" role="alert"><ShieldAlert size={18} /><div><strong>Quiz request failed</strong><span>{error}</span></div></div>}
      {loading ? <div className="panel quiz-loading"><LoaderCircle className="loading-spin" size={22} /> Loading scenarios</div> : finished ? <section className="panel quiz-finish"><div className="finish-icon"><ShieldCheck size={25} /></div><span className="eyebrow">CHALLENGE COMPLETE</span><h2>{score} <small>/ {scenarios.length}</small></h2><p>{remaining === 0 ? 'Time is up. Keep verifying through official channels.' : 'Every pause to verify can prevent a costly mistake.'}</p><div className="score-track"><i style={{ width: `${scenarios.length ? (score / scenarios.length) * 100 : 0}%` }} /></div><button className="button button-primary" type="button" onClick={restart}><RotateCcw size={15} /> Play again</button></section> : !started ? <section className="panel quiz-intro"><div className="quiz-orbit"><ShieldCheck size={32} /><span>60</span></div><div className="quiz-intro-copy"><span className="eyebrow">60-SECOND CHALLENGE</span><h2>Would you spot the pressure?</h2><p>Review offers, payment requests, links, job chats, and voice notes. Your score stays in this session.</p><div className="quiz-facts"><span><b>{scenarios.length}</b> SCENARIOS</span><i /><span><b>+1</b> PER CORRECT CALL</span></div><button className="button button-primary" type="button" onClick={() => { setStarted(true); setRemaining(duration) }}><ShieldCheck size={16} /> Start challenge <ArrowRight size={15} /></button></div></section> : scenario ? <section className="panel quiz-question"><div className="question-top"><span className="eyebrow">SCENARIO {String(index + 1).padStart(2, '0')} / {String(scenarios.length).padStart(2, '0')}</span><span className="question-category">{scenario.category}</span></div><div className="quiz-progress">{scenarios.map((item, itemIndex) => <i key={item.id} className={itemIndex < index ? 'done' : itemIndex === index ? 'current' : ''} />)}</div><h2>{scenario.prompt}</h2><div className="answer-row"><button type="button" className="answer-button answer-scam" onClick={() => chooseAnswer('SCAM')} disabled={Boolean(answered) || answerLoading}>{answerLoading ? <LoaderCircle className="loading-spin" size={16} /> : <ShieldAlert size={16} />} Flag as scam</button><button type="button" className="answer-button answer-safe" onClick={() => chooseAnswer('SAFE')} disabled={Boolean(answered) || answerLoading}>{answerLoading ? <LoaderCircle className="loading-spin" size={16} /> : <ShieldCheck size={16} />} Looks safe</button></div>{answered && <div className={`quiz-feedback ${answered.correct ? 'feedback-correct' : 'feedback-wrong'}`}><span className="feedback-icon">{answered.correct ? <Check size={17} /> : <X size={17} />}</span><div><strong>{answered.correct ? 'Good call' : `Not quite · ${answered.correct_answer}`}</strong><p>{answered.explanation}</p></div></div>}<div className="question-footer"><span>SCORE <b>{score}</b></span>{answered && <button className="button button-secondary" type="button" onClick={advance}>{index + 1 === scenarios.length ? 'Finish challenge' : 'Next scenario'} <ArrowRight size={15} /></button>}</div></section> : <div className="panel quiz-loading">No scenarios are available.</div>}
    </div>
  )
}