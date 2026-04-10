import { useState } from 'react'

interface ModerationResult {
  text: string
  is_allowed: boolean
  is_offensive: boolean
  confidence: number
  message: string
}

interface PostedComment {
  id: number
  text: string
  timestamp: Date
}

const API_URL = 'http://localhost:8000'

function App() {
  const [comment, setComment] = useState('')
  const [language, setLanguage] = useState<'en' | 'hi'>('en')
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<ModerationResult | null>(null)
  const [postedComments, setPostedComments] = useState<PostedComment[]>([])
  const [showShake, setShowShake] = useState(false)

  const moderateComment = async () => {
    if (!comment.trim()) return

    setIsLoading(true)
    setResult(null)

    try {
      const response = await fetch(`${API_URL}/moderate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: comment,
          language: language,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to moderate comment')
      }

      const data: ModerationResult = await response.json()
      setResult(data)

      if (data.is_allowed) {
        // Comment is safe - add to posted comments
        setPostedComments(prev => [
          { id: Date.now(), text: comment, timestamp: new Date() },
          ...prev,
        ])
        setComment('')
      } else {
        // Comment is offensive - trigger shake animation
        setShowShake(true)
        setTimeout(() => setShowShake(false), 500)
      }
    } catch (error) {
      console.error('Error:', error)
      setResult({
        text: comment,
        is_allowed: false,
        is_offensive: false,
        confidence: 0,
        message: 'Error connecting to moderation service. Please ensure the backend is running.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    moderateComment()
  }

  return (
    <div className="min-h-screen p-4 sm:p-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl mb-4 shadow-lg shadow-purple-500/30">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Comment Moderation</h1>
          <p className="text-gray-400">AI-powered hate speech detection to keep conversations safe</p>
        </div>

        {/* Comment Form */}
        <div className={`glass-card p-6 mb-6 ${showShake ? 'shake' : ''} ${result && !result.is_allowed ? 'pulse-blocked' : ''}`}>
          <form onSubmit={handleSubmit}>
            {/* Language Toggle */}
            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                  language === 'en'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                  language === 'hi'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                Hindi
              </button>
            </div>

            {/* Comment Input */}
            <textarea
              value={comment}
              onChange={(e) => {
                setComment(e.target.value)
                setResult(null)
              }}
              placeholder={language === 'en' ? 'Write your comment here...' : 'यहाँ अपनी टिप्पणी लिखें...'}
              className="input-field min-h-[120px] resize-none mb-4"
              disabled={isLoading}
            />

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || !comment.trim()}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Checking...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  Post Comment
                </>
              )}
            </button>
          </form>

          {/* Moderation Result */}
          {result && (
            <div className={`mt-4 p-4 rounded-xl border ${result.is_allowed ? 'status-allowed' : 'status-blocked'}`}>
              <div className="flex items-start gap-3">
                {result.is_allowed ? (
                  <svg className="w-6 h-6 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
                <div>
                  <p className="font-medium">{result.is_allowed ? 'Comment Posted!' : 'Comment Blocked'}</p>
                  <p className="text-sm opacity-80 mt-1">{result.message}</p>
                  {result.confidence > 0 && (
                    <p className="text-xs opacity-60 mt-2">
                      Confidence: {(result.confidence * 100).toFixed(1)}%
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Posted Comments */}
        {postedComments.length > 0 && (
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
              Posted Comments ({postedComments.length})
            </h2>
            <div className="space-y-3">
              {postedComments.map((c) => (
                <div key={c.id} className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <p className="text-gray-200">{c.text}</p>
                  <p className="text-xs text-gray-500 mt-2">
                    {c.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-8 text-gray-500 text-sm">
          <p>Powered by ML-based hate speech detection</p>
          <p className="mt-1">Supports English and Hindi languages</p>
        </div>
      </div>
    </div>
  )
}

export default App
