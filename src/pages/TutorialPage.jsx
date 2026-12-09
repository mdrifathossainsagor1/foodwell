import { useEffect, useState } from 'react'
import { PlayCircle } from 'lucide-react'
import InfoPageLayout from './InfoPageLayout'

export default function TutorialPage({ request, language, onChangeLanguage }) {
  const isBn = language === 'bn'
  const text = isBn
    ? {
        title: 'টিউটোরিয়াল ও সহায়তা',
        intro: 'FoodWell ব্যবহার শিখতে ভিডিও গাইড দেখুন।',
        loading: 'টিউটোরিয়াল লোড হচ্ছে…',
        empty: 'এখনও কোনো টিউটোরিয়াল প্রকাশ করা হয়নি।',
        loadError: 'টিউটোরিয়াল লোড করা যায়নি।',
      }
    : {
        title: 'Tutorial & Help',
        intro: 'Watch video guides to learn how to use FoodWell.',
        loading: 'Loading tutorials…',
        empty: 'No tutorials have been published yet.',
        loadError: 'Could not load tutorials.',
      }
  const [tutorials, setTutorials] = useState([])
  const [tutorialLoading, setTutorialLoading] = useState(true)
  const [tutorialError, setTutorialError] = useState('')

  useEffect(() => {
    let active = true
    request('/api/public/tutorials')
      .then(({ tutorials: entries }) => { if (active) setTutorials(entries || []) })
      .catch(() => { if (active) setTutorialError(text.loadError) })
      .finally(() => { if (active) setTutorialLoading(false) })
    return () => { active = false }
  }, [request, text.loadError])

  return (
    <InfoPageLayout title={text.title} intro={text.intro} language={language} onChangeLanguage={onChangeLanguage}>
      <div className="info-tutorials">
        {tutorialLoading && <div className="info-empty">{text.loading}</div>}
        {tutorialError && <p className="info-error" role="alert">{tutorialError}</p>}
        {!tutorialLoading && !tutorialError && tutorials.map((tutorial) => {
          const videoId = new URL(tutorial.video_url).searchParams.get('v')
          return <article className="info-tutorial" key={tutorial.id}>
            <PlayCircle color="#85601f" size={22} />
            <h2>{tutorial.title}</h2>
            {tutorial.description && <p>{tutorial.description}</p>}
            {videoId && <div className="info-video"><iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`} title={tutorial.title} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>}
          </article>
        })}
        {!tutorialLoading && !tutorialError && !tutorials.length && <div className="info-empty">{text.empty}</div>}
      </div>
    </InfoPageLayout>
  )
}
