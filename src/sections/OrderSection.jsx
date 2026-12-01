import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import ScrollReveal from '../components/ScrollReveal.jsx';
import formatLkr from '../currency.js';

function SectionTitle({ eyebrow, title, copy }) {
  return (
    <div className="section-title">
      <p className="eyebrow"><span />{eyebrow}</p>
      <h2>{title}</h2>
      <p className="section-copy">{copy}</p>
    </div>
  );
}

export default function OrderSection({ products, quantities, onQuantityChange, onClearOrder }) {
  const [fulfillment, setFulfillment] = useState('pickup');
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const selectedItems = products.filter((item) => quantities[item.id] > 0);
  const totalQuantity = Object.values(quantities).reduce((total, quantity) => total + quantity, 0);
  const totalCents = selectedItems.reduce(
    (total, item) => total + item.priceCents * quantities[item.id],
    0,
  );

  async function submitOrder(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus({ type: 'submitting', message: 'Sending your order request…' });

    const formData = new FormData(form);
    const payload = {
      customerName: formData.get('customerName'),
      contact: formData.get('contact'),
      fulfillment,
      deliveryAddress: formData.get('deliveryAddress'),
      notes: formData.get('notes'),
      website: formData.get('website'),
      items: selectedItems.map((item) => ({
        productId: item.id,
        quantity: quantities[item.id],
      })),
    };

    try {
      const endpoint = import.meta.env.DEV
        ? '/api/orders'
        : 'https://aurelia-coffee-orders-api-gajaananth08.projectsecond283.workers.dev/api/orders';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'We could not send your request. Please try again.');
      }

      setStatus({
        type: 'success',
        message: `Request received. Your reference is ${result.orderId}. We’ll confirm the details with you soon.`,
      });
      form.reset();
      onClearOrder();
      setFulfillment('pickup');
    } catch (error) {
      setStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'We could not send your request. Please try again.',
      });
    }
  }

  return (
    <section className="order-section section-pad" id="order">
      <ScrollReveal>
        <SectionTitle
          eyebrow="No rush, no checkout pressure"
          title={<>Your coffee,<br /><em>your way.</em></>}
          copy="Send us an order request. We’ll confirm availability and pickup or delivery details before anything is final."
        />
      </ScrollReveal>

      <div className="order-layout">
        <div className="order-summary">
          <h3>Your selection</h3>
          {selectedItems.length ? (
            <ul className="order-items">
              {selectedItems.map((item) => (
                <li className="order-item" key={item.id}>
                  <div>
                    <span className="order-item-name">{item.name}</span>
                    <span className="order-item-price">{formatLkr(item.priceCents)} each</span>
                  </div>
                  <div className="quantity-control" aria-label={`${item.name} quantity`}>
                    <button
                      type="button"
                      aria-label={`Remove one ${item.name}`}
                      onClick={() => onQuantityChange(item.id, -1)}
                    >−</button>
                    <span>{quantities[item.id]}</span>
                    <button
                      type="button"
                      aria-label={`Add one ${item.name}`}
                      disabled={totalQuantity >= 12}
                      onClick={() => onQuantityChange(item.id, 1)}
                    >+</button>
                  </div>
                  <strong className="order-item-total">
                    {formatLkr(item.priceCents * quantities[item.id])}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="order-empty">Your selection is waiting. Add a coffee from the collection above.</p>
          )}
          <div className="order-total">
            <span>Estimated subtotal</span>
            <strong>{formatLkr(totalCents)}</strong>
          </div>
          <p className="order-disclaimer">Prices are placeholders. No payment is collected here; we’ll confirm final pricing and any delivery details with you.</p>
        </div>

        <form className="order-form" onSubmit={submitOrder}>
          <h3>Where should we reach you?</h3>
          <label className="form-field">
            <span>Your name</span>
            <input name="customerName" autoComplete="name" minLength="2" maxLength="80" required />
          </label>
          <label className="form-field">
            <span>Email or phone</span>
            <input name="contact" autoComplete="email" maxLength="254" required />
          </label>
          <fieldset className="fulfillment-field">
            <legend>How would you like your order?</legend>
            <label>
              <input
                type="radio"
                name="fulfillment"
                value="pickup"
                checked={fulfillment === 'pickup'}
                onChange={() => setFulfillment('pickup')}
              />
              <span>Pickup</span>
            </label>
            <label>
              <input
                type="radio"
                name="fulfillment"
                value="delivery"
                checked={fulfillment === 'delivery'}
                onChange={() => setFulfillment('delivery')}
              />
              <span>Delivery</span>
            </label>
          </fieldset>
          {fulfillment === 'delivery' && (
            <label className="form-field">
              <span>Delivery address</span>
              <textarea name="deliveryAddress" autoComplete="street-address" minLength="8" maxLength="300" required rows="3" />
            </label>
          )}
          <label className="form-field">
            <span>Anything else? <small>Optional</small></span>
            <textarea name="notes" maxLength="500" rows="2" />
          </label>
          <div className="order-honeypot" aria-hidden="true">
            <label>Leave this field empty<input name="website" tabIndex="-1" autoComplete="off" /></label>
          </div>
          <button className="button button-dark order-submit" type="submit" disabled={!selectedItems.length || status.type === 'submitting'}>
            {status.type === 'submitting' ? 'Sending request…' : 'Send order request'}
            <ArrowRight size={16} />
          </button>
          <p className={`order-status order-status-${status.type}`} aria-live="polite">{status.message}</p>
          <p className="order-privacy">We only use your details to respond to this order request. No card details are collected.</p>
        </form>
      </div>
    </section>
  );
}
