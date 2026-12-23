import { useState, useRef, useEffect } from 'react'
import { streamChat } from '../api'

function Message({ msg }) {
  const isUser = msg.role === 'user'
  return (
    <div className={`flex gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs flex-shrink-0 ${
        isUser ? 'bg-blue-500 text-white' : 'bg-blue-100 text-blue-700'
      }`}>
        {isUser ? 'U' : 'AI'}
      </div>
      <div className={`max-w-[85%] whitespace-pre-wrap px-3 py-2 rounded-lg text-sm leading-relaxed break-words min-w-0 ${
        isUser
          ? 'bg-blue-600 text-white rounded-tr-sm'
          : 'bg-white border border-slate-200 text-slate-700 rounded-tl-sm'
      } ${msg.streaming ? 'streaming' : ''}`}>
        {msg.content}
      </div>
    </div>
  )
}

export default function ChatPanel({ sessionId, disabled }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Ask me about the saved ranking, score differences or stakeholder disagreements. Slider previews stay separate from the chat.' }
  ])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    const list = bottomRef.current?.parentElement
    if (list) list.scrollTop = list.scrollHeight
  }, [messages])

  const send = async () => {
    const text = input.trim()
    if (!text || streaming || disabled || !sessionId) return

    setInput('')
    const userMsg = { role: 'user', content: text }
    const historyForApi = messages.slice(1).filter((m) => !m.streaming && !m.failed).map((m) => ({
      role: m.role, content: m.content,
    }))

    setMessages((prev) => [...prev, userMsg, { role: 'assistant', content: '', streaming: true }])
    setStreaming(true)

    try {
      await streamChat(
        sessionId,
        text,
        historyForApi,
        (chunk) => {
          setMessages((prev) => {
            const next = [...prev]
            const last = next[next.length - 1]
            if (last?.streaming) next[next.length - 1] = { ...last, content: last.content + chunk }
            return next
          })
        },
        (failed) => {
          setMessages((prev) => {
            const next = [...prev]
            const last = next[next.length - 1]
            if (last?.streaming) next[next.length - 1] = { ...last, streaming: false, failed }
            return next
          })
          setStreaming(false)
        }
      )
    } catch {
      setMessages((prev) => {
        const next = [...prev]
        next[next.length - 1] = { role: 'assistant', content: 'Connection error. Please try again.', streaming: false, failed: true }
        return next
      })
      setStreaming(false)
    }
  }

  const SUGGESTIONS = [
    'Which requirement should be implemented first?',
    'Explain the methodology in simple terms',
    'How far ahead is the top item?',
    'Which requirements belong in the first sprint?',
  ]

  return (
    <div className="w-full xl:w-[304px] xl:sticky xl:top-0 h-[540px] xl:h-screen flex-shrink-0 flex flex-col border-l border-slate-200 bg-white">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
        <div className="flex items-center gap-2">
          <div>
            <p className="font-semibold text-slate-800 text-sm">AI Assistant</p>
            <p className="text-xs text-blue-700">
              {disabled ? 'Waiting for analysis...' : 'Ready'}
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {messages.map((msg, i) => (
          <Message key={i} msg={msg} />
        ))}
        {disabled && messages.length === 1 && (
          <div className="mt-4">
            <p className="text-xs text-slate-500 mb-2 text-center">Example questions after analysis:</p>
            <div className="flex flex-col gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  disabled
                  className="text-left text-xs px-3 py-2 rounded-lg bg-slate-50 text-slate-500 border border-dashed border-slate-200 cursor-default"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {!disabled && messages.length === 1 && (
          <div className="mt-2">
            <p className="text-xs text-slate-500 mb-2 text-center">Try asking:</p>
            <div className="flex flex-col gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => { setInput(s); inputRef.current?.focus() }}
                  className="text-left text-xs px-3 py-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 hover:bg-blue-100 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-100">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            placeholder={disabled ? 'Run analysis first...' : 'Ask a question...'}
            disabled={disabled || streaming}
            className="flex-1 min-w-0 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-500"
          />
          <button
            aria-label="Send message" onClick={send}
            disabled={!input.trim() || streaming || disabled || !sessionId}
            className="w-9 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {streaming ? (
              <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
