export const ContactPage = () => (
  <section className="section stack">
    <h1 className="page-title">Contact Us</h1>
    <div className="card contact-hero">
      <img
        src="https://picsum.photos/seed/contact-banner/1160/360"
        alt="Customer support desk"
        loading="lazy"
        decoding="async"
      />
    </div>
    <div className="card stack">
      <p>
        <strong>Phone:</strong> +91 90000 00000
      </p>
      <p>
        <strong>Email:</strong> support@vaagay.com
      </p>
      <p>
        <strong>Address:</strong> Tamil Nadu, India
      </p>
      <p>
        <strong>Working Hours:</strong> Monday to Saturday, 9:00 AM to 7:00 PM
      </p>
      <p>
        Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer non justo sem. Nunc
        vehicula luctus orci, sed dictum turpis tincidunt id.
      </p>
    </div>

    <form className="card form-grid">
      <input placeholder="Your Name" aria-label="Your Name" />
      <input placeholder="Mobile Number" aria-label="Mobile Number" />
      <input placeholder="Email Address" aria-label="Email Address" />
      <textarea placeholder="Message" aria-label="Message" />
      <button className="button brand" type="button">
        Send Message
      </button>
    </form>
  </section>
)
