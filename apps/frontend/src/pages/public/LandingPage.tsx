import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Specialty, MedicalService, Professional } from '@citassistema/shared-types';
import { fetchSpecialties, fetchServices, fetchProfessionals } from '../../services/api';
import { ClinicBranding, useClinicBranding } from '../../context/ClinicBrandingContext';
import { MaterialIcon } from '../../components/ui/MaterialIcon';
import { CurrencySelector } from '../../components/common/CurrencySelector';
import { useCurrency } from '../../context/CurrencyContext';
import { AiChatWidget } from '../../components/ai/AiChatWidget';
import './LandingPage.css';

const LineIcon: React.FC<{ name: 'calendar' | 'clock' | 'people' | 'check' | 'location' | 'phone' | 'mail' | 'service' }> = ({ name }) => {
  const paths: Record<typeof name, React.ReactNode> = {
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    people: <><circle cx="12" cy="8" r="3" /><path d="M5 20v-1a7 7 0 0 1 14 0v1" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
    location: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    phone: <path d="M5 4h3l2 4-2 2a14 14 0 0 0 6 6l2-2 4 2v3c0 1-1 2-2 2C10 20 4 14 3 6c0-1 1-2 2-2Z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
    service: <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M9 5V3h6v2m-3 4v8m-4-4h8" /></>,
  };
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
};

interface LandingPageProps {
  onStartBooking: (specialtyId?: string, serviceId?: string) => void;
  onNavigateLogin: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStartBooking, onNavigateLogin }) => {
  const { format, config, selected } = useCurrency();
  const { branding: tenantBranding, tenantSlug, isSuspended: tenantSuspended } = useClinicBranding();
  const [defaultBranding, setDefaultBranding] = useState<ClinicBranding | null>(null);
  const branding = tenantSlug ? tenantBranding : defaultBranding;
  const isSuspended = tenantSlug ? tenantSuspended : Boolean(branding && !branding.isActive);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [services, setServices] = useState<MedicalService[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [specialtyId, setSpecialtyId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const decorationRef = useRef<HTMLDivElement>(null);
  const bookingAvailable = !isSuspended && branding?.enableSelfBooking !== false;
  const clinicName = branding?.name || 'VitalSalud';
  const mapQuery = branding?.latitude != null && branding?.longitude != null ? `${branding.latitude},${branding.longitude}` : branding?.address;

  useEffect(() => {
    if (tenantSlug) return;
    const controller = new AbortController();
    fetch('/api/public/clinic-branding?slug=clinica-demo', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data: ClinicBranding | null) => { if (!controller.signal.aborted) setDefaultBranding(data); })
      .catch(() => { if (!controller.signal.aborted) setDefaultBranding(null); });
    return () => controller.abort();
  }, [tenantSlug]);

  useEffect(() => {
    if (tenantSlug && !tenantBranding?.id) return;
    let active = true;
    const clinicId = tenantSlug ? tenantBranding?.id : undefined;
    Promise.all([fetchSpecialties(clinicId), fetchServices(undefined, clinicId), fetchProfessionals(clinicId)])
      .then(([specialtyData, serviceData, professionalData]) => {
        if (!active) return;
        setSpecialties(specialtyData || []);
        setServices(serviceData || []);
        setProfessionals(professionalData || []);
      })
      .catch(() => { if (active) setCatalogError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tenantSlug, tenantBranding?.id]);

  const availableServices = useMemo(
    () => services.filter((service) => !specialtyId || service.specialtyId === specialtyId),
    [services, specialtyId],
  );
  const visibleServices = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return services.filter((service) =>
      (!filter || service.specialtyId === filter) &&
      (!term || `${service.name} ${service.description || ''}`.toLocaleLowerCase().includes(term)),
    );
  }, [services, filter, search]);

  return (
    <div className="clinic-home">
      <header className="clinic-home__header">
        <div className="clinic-home__nav-wrap">
          <a href="#inicio" className="clinic-home__brand" aria-label={`${clinicName}, inicio`}>
            {branding?.logoUrl ? <img src={branding.logoUrl} alt="" /> : <span className="clinic-home__brand-mark" aria-hidden="true">✳</span>}
            <span><strong>{clinicName}</strong><small>Atención y citas</small></span>
          </a>
          <nav className="clinic-home__nav" aria-label="Navegación principal">
            <a href="#servicios">Servicios</a>
            <a href="#especialidades">Especialidades</a>
            <a href="#profesionales">Profesionales</a>
          </nav>
          <div className="clinic-home__actions">
            <CurrencySelector />
            <button type="button" className="clinic-home__login" onClick={onNavigateLogin}>Ingresar <span>↗</span></button>
            <button type="button" className="clinic-home__button clinic-home__button--header" disabled={!bookingAvailable} onClick={() => onStartBooking()}>Agendar cita <span aria-hidden="true">→</span></button>
          </div>
        </div>
      </header>

      {isSuspended && <div className="clinic-home__notice" role="status">Las reservas en línea no están disponibles temporalmente. Contacta con el centro para más información.</div>}

      <main id="inicio">
        <section
          className="clinic-home__hero"
          onPointerMove={(event) => {
            if (event.pointerType !== 'mouse' || !decorationRef.current) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            decorationRef.current.style.setProperty('--motion-x', `${((event.clientX - bounds.left) / bounds.width - 0.5) * 12}px`);
            decorationRef.current.style.setProperty('--motion-y', `${((event.clientY - bounds.top) / bounds.height - 0.5) * 10}px`);
          }}
          onPointerLeave={() => {
            decorationRef.current?.style.removeProperty('--motion-x');
            decorationRef.current?.style.removeProperty('--motion-y');
          }}
        >
          <div className="clinic-home__hero-decoration" ref={decorationRef} aria-hidden="true">
            <svg viewBox="0 0 560 400" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
              <g stroke="currentColor" strokeWidth="1.3">
                <rect x="45" y="38" width="218" height="184" rx="9" />
                <path d="M45 79h218M88 25v26M219 25v26M75 109h18m25 0h18m25 0h18m25 0h18M75 143h18m25 0h18m25 0h18m25 0h18M75 177h18m25 0h18m25 0h18" strokeLinecap="round" />
                <circle cx="211" cy="177" r="12" />
                <path d="m206 177 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="300" y="190" width="205" height="134" rx="9" />
                <circle cx="337" cy="228" r="13" /><path d="M337 220v9l6 4M365 224h101M365 237h67M320 272h145M320 293h106" strokeLinecap="round" />
                <path d="M266 131h38M281 120v22M119 267h72M155 231v72" strokeLinecap="round" />
              </g>
            </svg>
          </div>
          <div className="clinic-home__hero-copy">
            <p className="clinic-home__hero-kicker">Tu bienestar, nuestra prioridad</p>
            <h1>Tu atención médica,<br /><em>más cerca de ti.</em></h1>
            <p className="clinic-home__lead">Encuentra la especialidad y el horario que necesitas para cuidar tu salud.</p>
            <div className="clinic-home__hero-actions"><button type="button" className="clinic-home__hero-link" disabled={!bookingAvailable} onClick={() => onStartBooking()}>Agendar cita <span aria-hidden="true">→</span></button><a href="#especialidades" className="clinic-home__hero-secondary">Ver especialidades</a></div>
            <div className="clinic-home__hero-note"><span className="clinic-home__note-line" /> Atención con cita previa</div>
          </div>

          <div className="clinic-home__hero-side"><div className="clinic-home__hero-visual" aria-hidden="true">
            <div className="clinic-home__hero-visual-frame"><img src="/images/healthcare-hero.png" alt="" /></div>
            <span className="clinic-home__hero-visual-detail"><MaterialIcon name="favorite" size={16} /> Atención cercana</span>
          </div>

          <div className="clinic-home__booking">
            <div className="clinic-home__booking-top"><span>RESERVA EN LÍNEA</span><span>01 / 03</span></div>
            <div className="clinic-home__booking-heading"><h2>Agenda tu cita</h2><p>Elige por dónde empezar.</p></div>
            <form onSubmit={(event) => {
              event.preventDefault();
              const selectedService = services.find((service) => service.id === serviceId);
              if (bookingAvailable) onStartBooking(specialtyId || selectedService?.specialtyId || undefined, serviceId || undefined);
            }}>
              <label htmlFor="home-specialty">Especialidad</label>
              <select id="home-specialty" value={specialtyId} onChange={(event) => { setSpecialtyId(event.target.value); setServiceId(''); }}>
                <option value="">Seleccionar especialidad</option>
                {specialties.map((specialty) => <option key={specialty.id} value={specialty.id}>{specialty.name}</option>)}
              </select>
              <label htmlFor="home-service">Servicio <span>Opcional</span></label>
              <select id="home-service" value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
                <option value="">Todos los servicios</option>
                {availableServices.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
              </select>
              <button type="submit" className="clinic-home__button clinic-home__submit" disabled={!bookingAvailable}>Continuar con la reserva <span aria-hidden="true">→</span></button>
            </form>
            <p className="clinic-home__booking-foot">Podrás elegir profesional, fecha y hora en el siguiente paso.</p>
          </div>
          </div>
        </section>

        <section className="clinic-home__strip" aria-label="Información de reserva">
          <div><span className="clinic-home__feature-icon"><LineIcon name="service" /></span><p>Servicios por especialidad</p></div>
          <div><span className="clinic-home__feature-icon"><LineIcon name="people" /></span><p>Profesionales de salud</p></div>
          <div><span className="clinic-home__feature-icon"><LineIcon name="calendar" /></span><p>Reserva en línea</p></div>
          <div><span className="clinic-home__feature-icon"><LineIcon name="clock" /></span><p>Consulta horarios</p></div>
        </section>

        <section id="servicios" className="clinic-home__section clinic-home__services">
          <div className="clinic-home__section-heading"><div><p className="clinic-home__eyebrow">CATÁLOGO DE ATENCIÓN</p><h2>Servicios disponibles</h2><p>Consulta los servicios y selecciona el que necesitas.</p></div><span className="clinic-home__section-index">01 / SERVICIOS</span></div>
          <div className="clinic-home__currency-bar">
            <CurrencySelector label="Moneda de los precios del catálogo" />
            {config && config.currency !== config.localCurrency && <span>Los equivalentes usan la tasa de la clínica y son orientativos.</span>}
          </div>
          {config && visibleServices.some((service) => service.currency && service.currency !== selected && !(config.exchangeRate && [config.currency, config.localCurrency].includes(service.currency) && [config.currency, config.localCurrency].includes(selected))) && <p className="clinic-home__currency-note">Algunos precios se muestran en su moneda original porque no hay una tasa configurada para convertirlos.</p>}
          <div className="clinic-home__filters">
            <label><span className="clinic-home__sr-only">Buscar servicio</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar un servicio" /></label>
            <div className="clinic-home__filter-chips" role="group" aria-label="Filtrar por especialidad">
              <button type="button" className={!filter ? 'is-active' : ''} aria-pressed={!filter} onClick={() => setFilter('')}>Todos los servicios ({services.length})</button>
              {specialties.map((specialty) => <button key={specialty.id} type="button" className={filter === specialty.id ? 'is-active' : ''} aria-pressed={filter === specialty.id} onClick={() => setFilter(specialty.id)}>{specialty.name}</button>)}
            </div>
          </div>
          {loading ? <p className="clinic-home__empty" role="status">Cargando servicios...</p> : catalogError ? <p className="clinic-home__empty" role="alert">No se pudo cargar el catálogo. Actualiza la página para volver a intentarlo.</p> : visibleServices.length === 0 ? <p className="clinic-home__empty" role="status">No hay servicios que coincidan con la búsqueda.</p> : (
            <div className="clinic-home__service-grid">
              {visibleServices.map((service) => <article className="clinic-home__service-card" key={service.id}>
                <div className="clinic-home__service-card-top"><span>{service.specialtyName || specialties.find((item) => item.id === service.specialtyId)?.name || 'Atención'}</span><span>{service.durationMinutes} min</span></div>
                <div className="clinic-home__service-card-content"><h3>{service.name}</h3>{service.description && <p>{service.description}</p>}</div>
                <div className="clinic-home__service-card-bottom">
                  <strong>{format(Number(service.price), service.currency || '').split(' (').map((part, index) => <span key={index}>{index > 0 ? `(${part}` : part}</span>)}</strong>
                  <span className="clinic-home__service-payment">{service.requiresDeposit ? 'Requiere adelanto' : 'Pago en recepción'}</span>
                  <button type="button" disabled={!bookingAvailable} onClick={() => onStartBooking(service.specialtyId, service.id)} aria-label={`Reservar ${service.name}`}>Reservar este servicio <span aria-hidden="true">→</span></button>
                </div>
              </article>)}
            </div>
          )}
        </section>

        <section id="especialidades" className="clinic-home__section clinic-home__specialties">
          <div className="clinic-home__section-heading"><div><p className="clinic-home__eyebrow">ÁREAS DE ATENCIÓN</p><h2>Especialidades</h2><p>Elige el área de atención para consultar sus servicios.</p></div><span className="clinic-home__section-index">02 / ESPECIALIDADES</span></div>
          {loading ? <p className="clinic-home__empty">Cargando especialidades...</p> : catalogError ? <p className="clinic-home__empty">No se pudieron cargar las especialidades.</p> : specialties.length === 0 ? <p className="clinic-home__empty">No hay especialidades disponibles.</p> : <div className="clinic-home__specialty-grid">{specialties.map((specialty) => <article className="clinic-home__specialty-card" key={specialty.id}>
            <div className="clinic-home__specialty-card-top"><span className="clinic-home__specialty-icon"><LineIcon name="service" /></span>{specialty.isActive && <span className="clinic-home__specialty-status">Atención activa</span>}</div>
            <h3>{specialty.name}</h3>{specialty.description && <p>{specialty.description}</p>}
            <button type="button" disabled={!bookingAvailable} onClick={() => onStartBooking(specialty.id)}>Ver servicios y agendar <span aria-hidden="true">→</span></button>
          </article>)}</div>}
        </section>

        <section id="profesionales" className="clinic-home__section clinic-home__professionals">
          <div className="clinic-home__section-heading"><div><p className="clinic-home__eyebrow">EQUIPO DE ATENCIÓN</p><h2>Profesionales</h2><p>Conoce al equipo disponible en el centro.</p></div><span className="clinic-home__section-index">03 / EQUIPO</span></div>
          {loading ? <p className="clinic-home__empty">Cargando profesionales...</p> : catalogError ? <p className="clinic-home__empty">No se pudo cargar el equipo.</p> : professionals.length === 0 ? <p className="clinic-home__empty">No hay profesionales publicados.</p> : <div className="clinic-home__professional-grid">{professionals.map((professional) => <article className="clinic-home__professional-card" key={professional.id}>
            <div className="clinic-home__professional-photo"><span aria-hidden="true">{professional.firstName?.charAt(0)}{professional.lastName?.charAt(0)}</span>{professional.avatarUrl && <img src={professional.avatarUrl} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}</div>
            <div className="clinic-home__professional-body"><h3>{professional.firstName} {professional.lastName}</h3>{professional.services?.length ? <p className="clinic-home__professional-specialties">{[...new Set(professional.services.map((service) => service.specialtyName).filter(Boolean))].join(', ')}</p> : null}{professional.licenseNumber && <p className="clinic-home__professional-license">Colegiatura: {professional.licenseNumber}</p>}{professional.bio && <p className="clinic-home__professional-bio">{professional.bio}</p>}<button type="button" disabled={!bookingAvailable} onClick={() => onStartBooking()}>Reservar cita <span aria-hidden="true">→</span></button></div>
          </article>)}</div>}
        </section>
        <section className="clinic-home__section clinic-home__conversion" aria-labelledby="conversion-title">
          <div className="clinic-home__conversion-box"><div><p className="clinic-home__conversion-kicker">TU PRÓXIMA CITA</p><h2 id="conversion-title">Tu atención comienza aquí</h2><p>Consulta los servicios y encuentra un horario disponible.</p><button type="button" disabled={!bookingAvailable} onClick={() => onStartBooking()}>Agendar cita <span aria-hidden="true">→</span></button></div><ul><li><LineIcon name="service" /> Elige tu servicio</li><li><LineIcon name="people" /> Selecciona un profesional</li><li><LineIcon name="calendar" /> Escoge fecha y hora</li><li><LineIcon name="check" /> Revisa tu reserva</li></ul></div>
        </section>
        <section className="clinic-home__section clinic-home__contact" id="contacto" aria-labelledby="contact-title">
          <div className="clinic-home__contact-info"><p className="clinic-home__eyebrow">INFORMACIÓN DEL CENTRO</p><h2 id="contact-title">Ubicación y contacto</h2><p>Consulta los datos del centro antes de tu visita.</p><dl>
            <div><dt><LineIcon name="location" /> Dirección</dt><dd>{branding?.address || branding?.city || 'Consulta la ubicación con el centro.'}</dd></div>
            {branding?.phone && <div><dt><LineIcon name="phone" /> Teléfono</dt><dd><a href={`tel:${branding.phone.replace(/[^\d+]/g, '')}`}>{branding.phone}</a></dd></div>}
            {branding?.email && <div><dt><LineIcon name="mail" /> Correo</dt><dd><a href={`mailto:${branding.email}`}>{branding.email}</a></dd></div>}
            <div><dt><LineIcon name="clock" /> Horarios</dt><dd>Consulta la disponibilidad al agendar.</dd></div>
          </dl></div>
          <div className="clinic-home__map"><span className="clinic-home__map-icon"><LineIcon name="location" /></span><h3>{branding?.name || 'Centro de atención'}</h3><p>{branding?.address || branding?.city || 'La dirección estará disponible cuando el centro la configure.'}</p>{mapQuery && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`} target="_blank" rel="noreferrer">Ver ubicación en el mapa ↗</a>}</div>
        </section>
      </main>
      <footer className="clinic-home__footer"><div className="clinic-home__footer-grid"><div><strong>{clinicName}</strong><p>Información y reserva de citas médicas.</p></div><div><strong>Atención</strong><a href="#servicios">Servicios</a><a href="#especialidades">Especialidades</a><a href="#profesionales">Profesionales</a></div><div><strong>Para pacientes</strong><button type="button" disabled={!bookingAvailable} onClick={() => onStartBooking()}>Agendar cita</button><a href="#contacto">Ubicación y contacto</a></div><div><strong>Acceso</strong><button type="button" onClick={onNavigateLogin}>Acceso al personal</button>{branding?.email && <a href={`mailto:${branding.email}`}>{branding.email}</a>}</div></div><div className="clinic-home__footer-legal">© {new Date().getFullYear()} {clinicName}. Todos los derechos reservados.</div></footer>
      <AiChatWidget branding={branding} services={services} bookingAvailable={bookingAvailable} onStartBooking={onStartBooking} />
    </div>
  );
};
