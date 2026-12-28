import Image from "next/image";
import Link from "next/link";
import { Lock, Mail, MapPin, Smartphone } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-orange-500/20 bg-[#120d0b] print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
          {/* Columna 1: Logo i història */}
          <div className="space-y-4">
            <Image
              src="/images/alhambra-logo.png"
              alt="Cine Alhambra · La Garriga - Des de 1913"
              width={200}
              height={38}
              className="h-9 w-auto object-contain brightness-0 invert"
            />
            <p className="max-w-md text-sm leading-relaxed text-stone-300">
              Construït el 1913 (amb una façana modernista) el local acumula
              cent anys d&apos;història d&apos;oci i cultura a la Garriga.
            </p>
          </div>

          {/* Columna 2: Contacte */}
          <div className="space-y-3.5">
            <h3 className="text-sm font-semibold text-white">Contacte</h3>
            <ul className="space-y-3 text-sm text-stone-300">
              <li className="flex items-center gap-3">
                <MapPin className="h-4 w-4 shrink-0 text-orange-400" />
                <span>c/ Calàbria nº13</span>
              </li>
              <li>
                <a
                  href="mailto:info@cinealhambra.com"
                  className="inline-flex items-center gap-3 transition-colors hover:text-orange-300"
                >
                  <Mail className="h-4 w-4 shrink-0 text-orange-400" />
                  <span>info@cinealhambra.com</span>
                </a>
              </li>
              <li>
                <a
                  href="tel:+34938716111"
                  className="inline-flex items-center gap-3 transition-colors hover:text-orange-300"
                >
                  <Smartphone className="h-4 w-4 shrink-0 text-orange-400" />
                  <span>93 871 61 11</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Columna 3: Nosaltres + Xarxes Socials */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white">Nosaltres</h3>
            <div>
              <Link
                href="/avis-legal"
                className="text-sm font-medium text-orange-400 transition-colors hover:text-orange-300 hover:underline"
              >
                Avís legal
              </Link>
            </div>

            <div className="flex items-center gap-4 pt-1">
              {/* X / Twitter */}
              <a
                href="https://x.com/CineAlhambra"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X (Twitter) de Cine Alhambra"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-800 bg-[#0c0908] text-stone-300 transition-colors hover:border-orange-500/60 hover:text-orange-400"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>

              {/* Facebook */}
              <a
                href="https://www.facebook.com/CineAlhambra/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook de Cine Alhambra"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-800 bg-[#0c0908] text-stone-300 transition-colors hover:border-orange-500/60 hover:text-orange-400"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
              </a>

              {/* Instagram */}
              <a
                href="https://www.instagram.com/cinealhambra_lagarriga/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram de Cine Alhambra"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-800 bg-[#0c0908] text-stone-300 transition-colors hover:border-orange-500/60 hover:text-orange-400"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm9.25 1.45a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-stone-800/80 pt-6 text-xs text-stone-500 sm:flex-row">
          <p>© {new Date().getFullYear()} Cine Alhambra · La Garriga</p>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-stone-500 transition-colors hover:text-orange-300"
          >
            <Lock className="h-3 w-3" />
            Accés Gestió
          </Link>
        </div>
      </div>
    </footer>
  );
}
