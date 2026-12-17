import { Link } from 'react-router-dom'
import { Camera, EyeOff, MapPin, Move, ShieldCheck, Wand2 } from 'lucide-react'
import { useHomeMedia } from '@/lib/homeMedia'
import { useMeta } from '@/hooks/useMeta'
import { Button } from '@/components/ui/button'
import { RevealImage, Reveal } from '@/components/ui/media'

/** Honest "coming soon" page: explains what Virtual Try-On will do. No fake interactive demo. */
export default function TryOn() {
  useMeta({ title: 'Virtual Try-On — coming soon', description: 'Preview Yakshi’s blouses on your own photo. Coming soon.' })
  const media = useHomeMedia()
  const img = media('hero_designer')
  const steps = [
    { icon: Camera, title: 'Add a front-facing photo', body: 'Upload one or take it with your camera — clear light, arms slightly away from your body.' },
    { icon: Wand2, title: 'We place the blouse', body: 'Body landmarks are found in your browser and the blouse is positioned over your shoulders and torso.' },
    { icon: Move, title: 'Adjust & compare', body: 'Resize, move and rotate it, then slide between before and after. Add it to your bag if you love it.' },
  ]
  return (
    <div>
      <section className="bg-sand">
        <div className="container-page grid items-center gap-10 py-12 md:grid-cols-[1.1fr_0.9fr] md:py-16">
          <Reveal>
            <span className="inline-block rounded-[2px] bg-gold/25 px-2 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold-ink">Coming soon</span>
            <h1 className="mt-4 text-4xl text-wine-900 md:text-6xl">Virtual Try-On</h1>
            <p className="mt-5 max-w-lg text-lg text-ink-muted">Soon you’ll be able to preview any of our blouses on your own photo before you buy — right here in your browser.</p>
            <p className="mt-4 max-w-lg text-sm text-ink-muted">To be clear about what it is: an <strong>approximate 2D preview</strong> to help you picture colour and style. It can’t show exact fit — for that, our size guide and boutique visits are best.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link to="/visit"><MapPin className="size-4" aria-hidden />Try in person instead</Link></Button>
              <Button asChild size="lg" variant="secondary"><Link to="/shop">Browse blouses</Link></Button>
            </div>
          </Reveal>
          <RevealImage src={img.src} alt={img.alt} className="mx-auto aspect-[4/5] w-full max-w-sm" priority />
        </div>
      </section>
      <section className="container-page py-14" aria-labelledby="how-h">
        <h2 id="how-h" className="text-3xl text-wine-900 md:text-4xl">How it will work</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {steps.map((st, n) => (
            <li key={st.title} className="border border-line bg-white/60 p-6">
              <span className="flex items-center gap-3"><span className="font-display text-3xl text-gold-ink">{n + 1}</span><st.icon className="size-5 text-wine-700" aria-hidden /></span>
              <h3 className="mt-3 font-sans text-base font-semibold">{st.title}</h3>
              <p className="mt-2 text-sm text-ink-muted">{st.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <p className="flex items-start gap-3 border border-line p-5 text-sm"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />Your photo will be processed on your own device and never stored without your clear permission.</p>
          <p className="flex items-start gap-3 border border-line p-5 text-sm"><EyeOff className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />Customer photos will never be used to train any AI model.</p>
        </div>
      </section>
    </div>
  )
}
