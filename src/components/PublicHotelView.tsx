"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  ArrowDown,
  Clock,
  Coffee,
  Compass,
  Flame,
  Mail,
  MapPin,
  MessageCircle,
  Moon,
  Mountain,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { BookingExperience } from "./BookingExperience";
import { buildWhatsAppUrl, formatShortDate } from "@/lib/format";
import type { HotelSettings, Room } from "@/lib/types";

export function PublicHotelView({
  initialSettings,
  initialRooms,
  mode = "home",
}: {
  initialSettings: HotelSettings;
  initialRooms: Room[];
  mode?: "home" | "reservas";
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const settings = initialSettings;

  // Day ("Amanecer en el Ingrumá") is primary; follows user toggle or system preference
  const isNight = useSyncExternalStore(
    (onStoreChange) => {
      const handler = () => onStoreChange();
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      window.addEventListener("ingruma-theme-change", handler);
      window.addEventListener("storage", handler);
      mq.addEventListener("change", handler);
      return () => {
        window.removeEventListener("ingruma-theme-change", handler);
        window.removeEventListener("storage", handler);
        mq.removeEventListener("change", handler);
      };
    },
    () => {
      const saved = window.localStorage.getItem("ingruma-theme-mode");
      if (saved === "dark") return true;
      if (saved === "light") return false;
      // Default primary experience is Light ("Amanecer en el Ingrumá")
      return false;
    },
    () => false
  );

  useEffect(() => {
    if (isNight) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isNight]);

  function toggleTheme() {
    const next = !isNight;
    window.localStorage.setItem("ingruma-theme-mode", next ? "dark" : "light");
    window.dispatchEvent(new Event("ingruma-theme-change"));
  }

  // Lenis Smooth Scroll + GSAP ScrollTrigger orchestration
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      if (mode === "home") {
        gsap.from(".hero-stagger", {
          y: 28,
          opacity: 0,
          duration: 0.9,
          stagger: 0.12,
          ease: "power3.out",
          clearProps: "transform",
        });

        if (heroImgRef.current) {
          gsap.to(heroImgRef.current, {
            yPercent: 14,
            scale: 1.06,
            ease: "none",
            scrollTrigger: {
              trigger: ".hero-section",
              start: "top top",
              end: "bottom top",
              scrub: true,
            },
          });
        }
      }

      if (progressRef.current) {
        gsap.to(progressRef.current, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.body,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
          },
        });
      }

      gsap.utils.toArray<HTMLElement>(".reveal-block").forEach((el) => {
        gsap.from(el, {
          y: 24,
          opacity: 0,
          duration: 0.75,
          ease: "power2.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 86%",
            once: true,
          },
        });
      });
    }, rootRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [mode]);

  const generalWhatsAppUrl = useMemo(
    () => buildWhatsAppUrl(settings, settings.whatsapp_message),
    [settings]
  );

  function scrollToBooking() {
    document
      .getElementById("reservar")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div
      ref={rootRef}
      className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300"
    >
      {/* Top GSAP Scroll Progress Bar */}
      <div
        ref={progressRef}
        className="fixed top-0 left-0 right-0 h-[2px] z-50 origin-left scale-x-0 bg-gradient-to-r from-[#78BE52] via-[#3A90C8] to-[#6B4C3E]"
        aria-hidden="true"
      />

      {/* Seasonal Suspension Banner */}
      {settings.seasonal_suspension && (
        <div
          role="region"
          aria-label="Aviso de temporada"
          className="bg-[#24401E] text-[#F6F3EC] border-b border-white/15"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-start md:items-center gap-3">
              <MessageCircle className="w-5 h-5 shrink-0 mt-0.5 md:mt-0 text-[#78BE52]" />
              <div className="text-sm leading-snug">
                <span className="font-semibold">{settings.suspension_title}</span>
                {(settings.suspension_start || settings.suspension_end) && (
                  <span className="ml-2 text-xs bg-white/12 px-2 py-0.5 rounded">
                    {formatShortDate(settings.suspension_start)} —{" "}
                    {formatShortDate(settings.suspension_end)}
                  </span>
                )}
                <p className="text-[#E3EBE0] text-xs sm:text-sm mt-0.5">
                  {settings.suspension_message}
                </p>
              </div>
            </div>
            <a
              href={generalWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 shrink-0 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] font-semibold text-sm px-4 py-2 rounded-md transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Reservar por WhatsApp
            </a>
          </div>
        </div>
      )}

      {/* Editorial Navigation */}
      <header className="sticky top-0 z-30 bg-[var(--bg-primary)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] transition-colors">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <span
              className={`inline-flex items-center transition-all ${
                isNight
                  ? "bg-[#F6F3EC]/95 backdrop-blur-md px-2.5 py-1 rounded-md border border-white/20"
                  : ""
              }`}
            >
              <img
                src="/logo-ingruma.avif"
                alt={settings.hotel_name}
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm text-[var(--text-muted)]">
            {mode === "home" ? (
              <>
                <a
                  href="#reservar"
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Alojamientos
                </a>
                <Link
                  href="/reservas"
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Página de Reservas
                </Link>
                <a
                  href="#rituales"
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Rituales de Altura
                </a>
                <a
                  href="#ubicacion"
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Mirador
                </a>
              </>
            ) : (
              <>
                <Link
                  href="/"
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Inicio
                </Link>
                <Link
                  href="/reservas"
                  className="text-[var(--text-primary)] font-medium"
                >
                  Reservas
                </Link>
                <Link
                  href="/#rituales"
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Rituales de Altura
                </Link>
                <a
                  href="#ubicacion"
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Mirador
                </a>
              </>
            )}
            <Link
              href="/admin"
              className="hover:text-[var(--text-primary)] transition-colors inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-sky)]" />
              Admin & CRM
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isNight
                  ? "Cambiar a Amanecer en el Ingrumá"
                  : "Cambiar a Noche en el Mirador"
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[#78BE52] transition-colors cursor-pointer"
            >
              {isNight ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#78BE52]" />
                  <span className="hidden sm:inline">Amanecer</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#3A90C8]" />
                  <span className="hidden sm:inline">Noche</span>
                </>
              )}
            </button>

            <Link
              href="/admin"
              className="lg:hidden text-xs font-medium px-2.5 py-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              Admin
            </Link>

            {settings.seasonal_suspension ? (
              <a
                href={generalWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] text-sm font-semibold px-4 py-2 rounded-md transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
            ) : mode === "home" ? (
              <button
                type="button"
                onClick={scrollToBooking}
                className="inline-flex items-center gap-2 bg-[var(--cta-primary)] hover:bg-[var(--cta-hover)] text-[var(--cta-text)] text-sm font-medium px-4 py-2 rounded-md transition-colors cursor-pointer"
              >
                Reservar
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-2 bg-[var(--cta-primary)] hover:bg-[var(--cta-hover)] text-[var(--cta-text)] text-sm font-medium px-4 py-2 rounded-md transition-colors"
              >
                Ver Santuario
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Immersive Cinematic Hero (Home Mode) */}
      {mode === "home" && (
        <section className="hero-section relative">
          <div className="relative h-[560px] sm:h-[640px] w-full overflow-hidden bg-[#121814]">
            <img
              ref={heroImgRef}
              src="/images/hero-ingruma.jpg"
              alt={`${settings.hotel_name} vista al Cerro Ingrumá`}
              className="w-full h-[115%] -mt-[5%] object-cover will-change-transform"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E1612]/80 via-[#1E1612]/30 to-transparent" />

            <div className="absolute inset-0 max-w-7xl mx-auto px-5 sm:px-8 flex flex-col justify-end pb-14 sm:pb-16">
              <div className="max-w-3xl text-[#F6F3EC]">
                <p className="hero-stagger text-xs sm:text-sm text-[#D7E3D2] mb-3 inline-flex items-center gap-2">
                  <Mountain className="w-4 h-4 text-[#78BE52]" />
                  <span>2.240 m s. n. m.</span>
                  <span className="text-white/40">|</span>
                  <span>{settings.address}</span>
                </p>

                <h1 className="hero-stagger font-display text-4xl sm:text-6xl lg:text-7xl font-medium tracking-tight leading-[1.03]">
                  Sobre las nubes del Cerro Ingrumá.
                </h1>

                <p className="hero-stagger mt-4 text-base sm:text-lg text-[#E4DFD5] leading-relaxed max-w-xl">
                  {settings.tagline}. Cabañas privadas, domos geodésicos y
                  habitaciones de montaña sobre el bosque de niebla.
                </p>

                {/* Floating Booking Dock CTA */}
                <div className="hero-stagger mt-7 flex flex-wrap items-center gap-3">
                  {settings.seasonal_suspension ? (
                    <a
                      href={generalWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] font-semibold text-sm px-6 py-3 rounded-md transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Reservar por WhatsApp
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={scrollToBooking}
                      className="inline-flex items-center gap-2 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] font-semibold text-sm px-6 py-3 rounded-md transition-colors cursor-pointer"
                    >
                      Reservar ahora
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  )}

                  <Link
                    href="/reservas"
                    className="inline-flex items-center gap-2 bg-[#F6F3EC]/12 hover:bg-[#F6F3EC]/20 backdrop-blur-sm text-[#F6F3EC] border border-white/25 text-sm font-medium px-5 py-3 rounded-md transition-colors"
                  >
                    Explorar alojamientos
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Interactive 3-Step Booking & Categorized Accommodations View */}
      <BookingExperience settings={settings} initialRooms={initialRooms} />

      {/* High-Altitude Rituals (Home Mode) */}
      {mode === "home" && (
        <section
          id="rituales"
          className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)] py-14 sm:py-18 transition-colors"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="reveal-block max-w-2xl mb-10">
              <h2 className="font-display text-3xl sm:text-4xl font-medium">
                Rituales de Alta Montaña
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--text-muted)]">
                Experiencias diseñadas al ritmo de la neblina y el bosque
                caldense.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="reveal-block border-t border-[var(--border-subtle)] pt-5">
                <Coffee className="w-5 h-5 text-[#78BE52] mb-3" />
                <h3 className="font-semibold text-base">
                  Desayuno y café de ladera
                </h3>
                <p className="mt-1.5 text-sm text-[var(--text-muted)] leading-relaxed">
                  Cosechado en las montañas de Riosucio y preparado en métodos
                  manuales mientras la niebla despeja el valle.
                </p>
              </div>
              <div className="reveal-block border-t border-[var(--border-subtle)] pt-5">
                <Compass className="w-5 h-5 text-[var(--accent-sky)] mb-3" />
                <h3 className="font-semibold text-base">
                  Sendero a la Cruz del Ingrumá
                </h3>
                <p className="mt-1.5 text-sm text-[var(--text-muted)] leading-relaxed">
                  Caminatas privadas al amanecer con avistamiento de aves andinas
                  y panorámicas de 360° sobre el Eje Cafetero.
                </p>
              </div>
              <div className="reveal-block border-t border-[var(--border-subtle)] pt-5">
                <Flame className="w-5 h-5 text-[#6B4C3E] dark:text-[#78BE52] mb-3" />
                <h3 className="font-semibold text-base">
                  Noches de chimenea y silencio
                </h3>
                <p className="mt-1.5 text-sm text-[var(--text-muted)] leading-relaxed">
                  Check-in desde las {settings.check_in_time} y check-out hasta
                  las {settings.check_out_time}, con asistencia directa de
                  concierge por WhatsApp.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer
        id="ubicacion"
        className="bg-[#121814] text-[#F6F3EC] py-12 mt-auto border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <span className="inline-flex items-center bg-[#F6F3EC] px-3 py-1.5 rounded-md">
              <img
                src="/logo-ingruma.avif"
                alt={settings.hotel_name}
                className="h-10 w-auto object-contain"
              />
            </span>
            <p className="mt-3 text-sm text-[#AEB8B1] max-w-sm leading-relaxed">
              {settings.tagline}.
            </p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-white">Mirador & Recepción</p>
            <p className="flex items-center gap-2 text-[#C8CFC9]">
              <MapPin className="w-4 h-4 text-[#78BE52]" />
              {settings.address}
            </p>
            <p className="flex items-center gap-2 text-[#C8CFC9]">
              <Mail className="w-4 h-4 text-[#52A7DF]" />
              {settings.contact_email}
            </p>
            <p className="flex items-center gap-2 text-[#C8CFC9]">
              <Clock className="w-4 h-4 text-[#78BE52]" />
              Check-in {settings.check_in_time} · Check-out{" "}
              {settings.check_out_time}
            </p>
          </div>
          <div className="flex flex-col justify-between items-start md:items-end gap-4">
            <a
              href={generalWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] text-sm font-semibold px-4 py-2.5 rounded-md transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Concierge WhatsApp
            </a>
            <Link
              href="/admin"
              className="text-xs text-[#AEB8B1] hover:text-white underline underline-offset-4"
            >
              Acceso administrativo y CRM →
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
