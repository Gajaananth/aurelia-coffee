import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

const links = [
  ['Home', '#home'],
  ['Menu', '#collection'],
  ['Our Story', '#story'],
  ['Gallery', '#gallery'],
  ['Location', '#contact'],
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <a className="brand" href="#home" aria-label="Aurelia Coffee home" onClick={closeMenu}>
        <span className="brand-emblem" aria-hidden="true">
          <svg viewBox="0 0 36 36" fill="none" width="32" height="32">
            <path
              d="M25.5 6.5C18.2 5.2 10.6 9.8 8.6 17.2C7.2 22.4 9.1 27.6 13.1 30.2C11.4 25.1 13.2 18.6 18.6 14.3C22.4 11.3 25.2 9.4 25.5 6.5Z"
              fill="#381b10"
            />
            <path
              d="M14.2 30.6C21.4 31.4 28.1 26.3 29.4 18.9C30.2 14.2 28.4 9.9 25.1 7.6C26.1 12.6 23.8 18.8 18.4 22.9C15.4 25.2 13.9 27.9 14.2 30.6Z"
              fill="#b8794e"
            />
          </svg>
        </span>
      </a>

      <button
        className="menu-toggle"
        type="button"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>

      <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
        {links.map(([label, href]) => (
          <a key={href} href={href} onClick={closeMenu}>{label}</a>
        ))}
        <a className="nav-order-mobile" href="#collection" onClick={closeMenu}>
          Order Now <ShoppingBag size={14} />
        </a>
      </nav>

      <a className="nav-order-pill" href="#collection" onClick={closeMenu}>
        Order Now <ShoppingBag size={14} />
      </a>
    </header>
  );
}
