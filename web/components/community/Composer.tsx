'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ImagePlus, Loader2, MapPin, Send, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { POST_TOPICS, communityImagePath, friendlyWriteError } from '@/lib/community'
import { createPost, rowToPost, uploadCommunityPhoto, type Author, type FeedPost } from '@/lib/communityData'
import { resizePhoto } from '@/lib/imageResize'

export type ComposerHandle = { focus: (topic?: string) => void }

type Props = {
  userId: string
  userProfile: Author | null
  v2: boolean                                  // migration 018 applied: photos + city tags
  location: { label: string; origin: { lat: number; lon: number } | null }
  fixedTopic?: string                          // Happy Tails composer posts only as 'stories'
  placeholder?: string
  onPosted: (p: FeedPost) => void
}

const MAX_LEN = 1000

const Composer = forwardRef<ComposerHandle, Props>(function Composer(
  { userId, userProfile, v2, location, fixedTopic, placeholder, onPosted }, ref,
) {
  const [supabase] = useState(createClient)
  const [content, setContent]   = useState('')
  const [topic, setTopic]       = useState(fixedTopic ?? 'general')
  const [photo, setPhoto]       = useState<Blob | null>(null)
  const [preview, setPreview]   = useState<string | null>(null)
  const [tagCity, setTagCity]   = useState(true)
  const [busy, setBusy]         = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useImperativeHandle(ref, () => ({
    focus: (t?: string) => {
      if (t && !fixedTopic) setTopic(t)
      textRef.current?.focus()
      textRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    },
  }), [fixedTopic])

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const expanded = content.length > 0 || !!photo

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    try {
      const blob = await resizePhoto(file)
      setPhoto(blob)
      setPreview(URL.createObjectURL(blob))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't use that photo.")
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const clearPhoto = () => { setPhoto(null); setPreview(null) }

  const submit = async () => {
    const text = content.trim()
    if (!text) { setError(photo ? 'Add a few words about your photo.' : null); return }
    setBusy(true); setError(null)

    let imagePath: string | null = null
    if (photo && v2) {
      imagePath = communityImagePath(userId)
      const upErr = await uploadCommunityPhoto(supabase, imagePath, photo)
      if (upErr) { setBusy(false); setError('Photo upload failed. Please try again.'); return }
    }

    const useCity = v2 && tagCity && !!location.label && !!location.origin
    const { data, error } = await createPost(supabase, {
      userId, content: text, topic: fixedTopic ?? topic, imagePath,
      city: useCity ? location.label : null,
      lat: useCity ? location.origin!.lat : null,
      lon: useCity ? location.origin!.lon : null,
    }, v2)
    setBusy(false)
    if (error || !data) { setError(friendlyWriteError(error?.message, 'Could not post. Please try again.')); return }

    onPosted(rowToPost(supabase, data, userProfile, false))
    setContent(''); clearPhoto()
    if (textRef.current) textRef.current.style.height = 'auto'
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-3 mb-3">
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-lg flex-shrink-0" aria-hidden="true">
          {userProfile?.avatar ?? '🙂'}
        </div>
        <textarea
          ref={textRef}
          value={content}
          onChange={e => {
            setContent(e.target.value)
            e.target.style.height = 'auto'
            e.target.style.height = `${e.target.scrollHeight}px`
          }}
          placeholder={placeholder ?? 'Share a tip, story, or question…'}
          aria-label={placeholder ?? 'Write a post'}
          rows={2}
          maxLength={MAX_LEN}
          className="flex-1 text-sm text-gray-800 placeholder:text-gray-400 outline-none resize-none leading-relaxed pt-1.5"
          style={{ minHeight: '2.75rem' }}
        />
      </div>

      {preview && (
        <div className="relative mt-2 ml-11 rounded-xl overflow-hidden bg-gray-100" style={{ aspectRatio: '4 / 3' }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
          <img src={preview} alt="Selected photo" className="w-full h-full object-cover" />
          <button onClick={clearPhoto} className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center" aria-label="Remove photo">
            <X size={14} />
          </button>
        </div>
      )}

      {expanded && !fixedTopic && (
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none mt-2 ml-11" role="radiogroup" aria-label="Topic">
          {POST_TOPICS.map(t => (
            <button key={t.value}
              onClick={() => setTopic(t.value)}
              role="radio"
              aria-checked={topic === t.value}
              className={`text-[11px] font-medium px-2 py-1 rounded-full border whitespace-nowrap transition-colors ${
                topic === t.value ? 'text-white border-transparent' : 'text-gray-500 border-gray-200'
              }`}
              style={topic === t.value ? { backgroundColor: t.color } : {}}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-gray-100">
        {v2 && (
          <>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => pickPhoto(e.target.files?.[0])} />
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-800 px-2 py-1.5 rounded-full hover:bg-gray-100"
            >
              <ImagePlus size={15} /> Photo
            </button>
          </>
        )}
        {v2 && location.label && location.origin && (
          <button
            onClick={() => setTagCity(v => !v)}
            aria-pressed={tagCity}
            className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-full min-w-0 ${
              tagCity ? 'text-blue-600 bg-blue-50' : 'text-gray-400 hover:bg-gray-100 line-through'
            }`}
            title={tagCity ? 'Shown on your post so neighbors can find it. Tap to hide.' : 'Tap to show your city'}
          >
            <MapPin size={13} className="flex-shrink-0" />
            <span className="truncate max-w-[120px]">{location.label}</span>
          </button>
        )}
        <div className="flex-1" />
        {content.length > MAX_LEN - 100 && (
          <span className="text-[10px] text-gray-400">{MAX_LEN - content.length}</span>
        )}
        <button
          onClick={submit}
          disabled={busy || !content.trim()}
          className="flex items-center gap-1.5 text-xs font-semibold text-white px-3.5 py-1.5 rounded-full disabled:opacity-40"
          style={{ backgroundColor: '#e05a4e' }}
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Post
        </button>
      </div>
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  )
})

export default Composer
