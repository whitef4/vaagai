export const HomePageScaffold = () => {
  return (
    <section className="space-y-6">
      <span className="inline-flex rounded-full bg-brand-300/25 px-3 py-1 text-xs font-semibold text-brand-600">
        Step 1 Scaffold
      </span>
      <h1 className="text-3xl font-semibold text-zinc-900 sm:text-4xl">Vaagay Organic Storefront</h1>
      <p className="max-w-2xl text-zinc-600">
        React + Vite + Tailwind scaffold is ready. Next steps will implement full pixel-perfect sections,
        product data, Zustand stores, and all requested pages/features.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {['Hero Slider', 'Organic Categories', 'Best Selling', 'Vaagy Special', 'Combo Offers', 'Trust Badges'].map((item) => (
          <article key={item} className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-brand-600">{item}</h2>
            <p className="mt-2 text-sm text-zinc-600">Section placeholder for implementation in upcoming steps.</p>
          </article>
        ))}
      </div>
    </section>
  )
}
