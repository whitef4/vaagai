type ScaffoldPageProps = {
  title: string
  subtitle?: string
}

export const ScaffoldPage = ({ title, subtitle = 'This page shell is ready for Step-wise implementation.' }: ScaffoldPageProps) => {
  return (
    <section className="rounded-2xl border border-brand-300/40 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-semibold text-brand-600">{title}</h1>
      <p className="mt-2 text-sm text-zinc-600">{subtitle}</p>
    </section>
  )
}
