import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name is required.'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.'),
})

type ContactValues = z.infer<typeof contactSchema>

const stores = ['Erode', 'Salem', 'Coimbatore', 'Chennai', 'Nagercoil']

const inputClassName =
  'w-full rounded-xl border border-brand-300/40 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none ring-brand-300/40 focus:ring-2'

export const ContactPageStep11 = () => {
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      message: '',
    },
  })

  const submit = handleSubmit(async () => {
    await new Promise((resolve) => setTimeout(resolve, 500))
    setStatusMessage('Thanks for reaching out. Our team will contact you shortly.')
    reset()
  })

  return (
    <section className="space-y-6">
      <header className="rounded-3xl border border-brand-300/40 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">Contact Us</h1>
        <p className="mt-1 text-sm text-zinc-600">We’re here to help with orders, product queries, and support.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={submit} className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-lg font-semibold text-zinc-900">Send a Message</h2>
          <div className="mt-4 grid gap-3">
            <div>
              <input {...register('name')} className={inputClassName} placeholder="Name" />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
            </div>
            <div>
              <input {...register('email')} className={inputClassName} placeholder="Email" />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <div>
              <input {...register('phone')} className={inputClassName} placeholder="Phone" />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
            </div>
            <div>
              <textarea {...register('message')} rows={5} className={inputClassName} placeholder="Message" />
              {errors.message && <p className="mt-1 text-xs text-red-600">{errors.message.message}</p>}
            </div>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-4 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            {isSubmitting ? 'Sending...' : 'Submit'}
          </button>
          {statusMessage && <p className="mt-3 text-sm text-zinc-700">{statusMessage}</p>}
        </form>

        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <article className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-lg font-semibold text-zinc-900">Quick Contact</h2>
            <p className="mt-2 text-sm text-zinc-700">WhatsApp: +91 90000 00000</p>
            <p className="text-sm text-zinc-700">Email: hello@vaagay.in</p>
            <p className="text-sm text-zinc-700">Phone: +91 90000 00000</p>
            <a
              href="https://wa.me/919000000000"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex rounded-xl border border-brand-300/50 px-4 py-2 text-xs font-semibold text-zinc-700 hover:border-brand-600 hover:text-brand-700"
            >
              Chat on WhatsApp
            </a>
          </article>

          <article className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-lg font-semibold text-zinc-900">Store Locations</h2>
            <ul className="mt-2 space-y-1 text-sm text-zinc-700">
              {stores.map((store) => (
                <li key={store}>{store}</li>
              ))}
            </ul>
          </article>
        </aside>
      </div>
    </section>
  )
}
