import { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import Home from './components/Home';
import History from './components/History';
import ProposalViewer from './components/ProposalViewer';
import { ProposalTypeRouter } from './components/ProposalTypeRouter';
import Calculator from './components/Calculator';
import SalesCompModel from './components/SalesCompModel';
import Login from './components/Login';
import Register from './components/Register';
import AdminDashboard from './components/AdminDashboard';
import EmployeeGallery from './components/EmployeeGallery';
import ManagerGallery from './components/ManagerGallery';
import PhotographerDashboard from './components/PhotographerDashboard';
import PhotographerEventManager from './components/PhotographerEventManager';
import { HeadshotsPage } from './components/HeadshotsPage';
import { CustomUrlResolver } from './components/CustomUrlResolver';
import { SlugResolver } from './components/SlugResolver';
import { WorkhumanSlugResolver } from './components/WorkhumanSlugResolver';
import { ProposalProvider } from './contexts/ProposalContext';
import { HolidayPageProvider } from './contexts/HolidayPageContext';
import { SocialMediaPageProvider } from './contexts/SocialMediaPageContext';
import { QRCodeSignProvider } from './contexts/QRCodeSignContext';
import { SignUpLinkProvider } from './contexts/SignUpLinkContext';
import { ClientEmailProvider } from './contexts/ClientEmailContext';
import { InvoiceProvider } from './contexts/InvoiceContext';
import { ProAgreementProvider } from './contexts/ProAgreementContext';
import { GenericLandingPageProvider } from './contexts/GenericLandingPageContext';
import { SurveyProvider } from './contexts/SurveyContext';
import { DevTaskProvider } from './contexts/DevTaskContext';
import { AuthProvider } from './contexts/AuthContext';
import PrivateRoute from './components/PrivateRoute';
import { testSupabaseConnection } from './lib/supabaseClient';
import { Navigation } from './components/Navigation';
import { useSidebarCollapsed } from './hooks/useSidebarCollapsed';
import { config } from './config';
import { LoadingSpinner } from './components/LoadingSpinner';

// Lazy load components
const BrochurePage = lazy(() => import('./components/BrochurePage'));
const PDFViewer = lazy(() => import('./components/PDFViewer'));
const HolidayProposal = lazy(() => import('./components/HolidayProposal'));
const HolidayPageManager = lazy(() => import('./components/HolidayPageManager'));
const SocialMediaProposal = lazy(() => import('./components/SocialMediaProposal'));
const SocialMediaPageManager = lazy(() => import('./components/SocialMediaPageManager'));
const SponsorPagesManager = lazy(() => import('./components/SponsorPagesManager'));
const QRCodeSignManager = lazy(() => import('./components/QRCodeSignManager'));
const SignUpLinkManager = lazy(() => import('./components/SignUpLinkManager'));
const QRCodeSignDisplay = lazy(() => import('./components/QRCodeSignDisplay'));
const MindfulnessProgramManager = lazy(() => import('./components/MindfulnessProgramManager'));
const GenericLandingPageManager = lazy(() => import('./components/GenericLandingPageManager'));
const GenericLandingPage = lazy(() => import('./components/GenericLandingPage'));
const ConferenceOnePager = lazy(() => import('./components/ConferenceOnePager'));
const ServiceMenuPage = lazy(() => import('./components/ServiceMenuPage'));
const Plan2026 = lazy(() => import('./components/Plan2026'));
const Plan2026ML = lazy(() => import('./components/Plan2026ML'));
const BrokerPlan = lazy(() => import('./components/BrokerPlan'));
const CLELandingPage = lazy(() => import('./components/CLELandingPage'));
const ClientEmailManager = lazy(() => import('./components/ClientEmailManager'));
const InvoiceManager = lazy(() => import('./components/InvoiceManager'));
const ProAgreementManager = lazy(() => import('./components/ProAgreementManager'));
const SiteChatManager = lazy(() => import('./components/SiteChatManager'));
const ProAgreementSigning = lazy(() => import('./components/ProAgreementSigning'));
const NassauBudgetReview = lazy(() => import('./components/NassauBudgetReview'));
const LowerPyneDashboard = lazy(() => import('./components/LowerPyneDashboard'));
const DraftKingsReport = lazy(() => import('./components/DraftKingsReport'));
const DraftKingsLVReport = lazy(() => import('./components/DraftKingsLVReport'));
const DraftKingsSpendReport = lazy(() => import('./components/DraftKingsSpendReport'));
const BisnowReport = lazy(() => import('./components/BisnowReport'));
const KeplerReport = lazy(() => import('./components/KeplerReport'));
const YW3OnePager = lazy(() => import('./components/YW3OnePager'));
const AACSBOnePager = lazy(() => import('./components/AACSBOnePager'));
const SponsorOnePager = lazy(() => import('./components/sponsor/SponsorOnePager'));
const SponsorDeck = lazy(() => import('./components/sponsor/SponsorDeck'));
const RedesignPreview = lazy(() => import('./components/RedesignPreview'));
const ProposalGalleryAdmin = lazy(() => import('./components/ProposalGalleryAdmin'));
const UsersManagement = lazy(() => import('./components/UsersManagement'));
const UpcomingEvents = lazy(() => import('./components/UpcomingEvents'));
const OpsDashboard = lazy(() => import('./components/ops/OpsDashboard'));
const SalesIntelligence = lazy(() => import('./components/SalesIntelligence'));
const EducationReview = lazy(() => import('./components/EducationReview'));
const WorkhumanProject = lazy(() => import('./components/WorkhumanProject'));
const WorkhumanBoothDesigns = lazy(() => import('./components/WorkhumanBoothDesigns'));
const WorkhumanTVLoop = lazy(() => import('./components/WorkhumanTVLoop'));
const WorkhumanLeads = lazy(() => import('./components/WorkhumanLeads'));
// WorkhumanOutreachQueue (pre-event Tier-1A queue) is no longer routed —
// /workhuman-leads/outreach now redirects to /personal-notes. Component is
// kept on disk in case the pre-event flow gets revived for a future event.
const WorkhumanPersonalNoteQueue = lazy(() => import('./components/WorkhumanPersonalNoteQueue'));
const WorkhumanBooth = lazy(() => import('./components/WorkhumanBooth'));
const BookACallLanding = lazy(() => import('./components/BookACallLanding'));
const BookACallLandingRefresh = lazy(() => import('./components/BookACallLandingRefresh'));
const WellnessFundsOnePager = lazy(() => import('./components/WellnessFundsOnePager'));
const SterlingPartnerPage = lazy(() => import('./components/SterlingPartnerPage'));
const BrokerPartnerPage = lazy(() => import('./components/broker/BrokerPartnerPage'));
const ClientExperiencesPage = lazy(() => import('./components/experiences/ClientExperiencesPage'));
const SurveyManager = lazy(() => import('./components/SurveyManager'));
const SurveyDisplay = lazy(() => import('./components/SurveyDisplay'));
const SurveyResultsPublic = lazy(() => import('./components/SurveyResultsPublic'));
const DevTaskManager = lazy(() => import('./components/DevTaskManager'));

function App() {
  const location = useLocation();
  const { collapsed: sidebarCollapsed } = useSidebarCollapsed();
  const isSharedView = location.pathname.startsWith('/shared/') || 
    (location.pathname.startsWith('/proposal/') && location.search.includes('shared=true')) ||
    location.pathname === '/brochure' ||
    (location.pathname.startsWith('/brochures/') && location.search.includes('shared=true')) ||
    location.pathname.startsWith('/gallery/') ||
    location.pathname.startsWith('/manager/') ||
    location.pathname.startsWith('/photographer/') ||
    location.pathname === '/holiday-proposal' ||
    location.pathname.startsWith('/holiday-page/') ||
    location.pathname === '/holiday-generic' ||
    location.pathname === '/holiday2025' ||
    location.pathname === '/social-media/linkedin' ||
    location.pathname === '/social-media/meta' ||
    location.pathname === '/social-media-pages/linkedin' ||
    location.pathname === '/social-media-pages/meta' ||
    location.pathname.startsWith('/qr-code-sign/') ||
    location.pathname.startsWith('/generic-landing-page/') ||
    location.pathname === '/corporatepartnerships' ||
    location.pathname === '/2026-plan' ||
    location.pathname === '/2026-plan-ml' ||
    location.pathname === '/broker-plan' ||
    location.pathname === '/cle' ||
    location.pathname.startsWith('/cle/') ||
    location.pathname === '/195-nassau' ||
    location.pathname === '/lower-pyne' ||
    location.pathname === '/yw3' ||
    location.pathname.startsWith('/sponsor/') ||
    location.pathname.startsWith('/lounge/') ||
    location.pathname === '/draftkings' ||
    location.pathname === '/draftkings-report' ||
    location.pathname === '/draftkings-lv' ||
    location.pathname === '/draftkings/lv' ||
    location.pathname === '/draftkings-spend' ||
    location.pathname === '/draftkings/spend' ||
    location.pathname.startsWith('/p/') ||
    location.pathname.startsWith('/r/') ||
    location.pathname.startsWith('/sign/') ||
    location.pathname === '/workhuman-tv' ||
    location.pathname.startsWith('/book-a-call') ||
    location.pathname.startsWith('/wellness-funds') ||
    location.pathname.startsWith('/partners/') ||
    location.pathname.startsWith('/experiences/') ||
    location.pathname.startsWith('/conference') ||
    location.pathname.startsWith('/menu') ||
    location.pathname.startsWith('/info') ||
    location.pathname.startsWith('/workhuman/recharge') ||
    location.pathname.startsWith('/survey/') ||
    location.pathname.startsWith('/survey-results/');

  useEffect(() => {
    // Non-blocking initialization - don't await or block rendering
    const initializeApp = async () => {
      try {
        // Use setTimeout to ensure this doesn't block initial render
        setTimeout(async () => {
        const connected = await testSupabaseConnection();
        if (!connected) {
          console.error('Failed to establish connection to Supabase after multiple attempts');
        }
        }, 100);
      } catch (error) {
        console.error('Failed to initialize app:', error);
      }
    };

    initializeApp();
  }, []);

  return (
    <AuthProvider>
      <ProposalProvider>
        <HolidayPageProvider>
        <div className="min-h-screen flex flex-col bg-gray-100">
          {!isSharedView && <Navigation />}
          {/* overflow-y-auto is omitted on shared (client) views: the shell is
              min-h-screen so the document is the real scroller and the class
              never scrolls anything — but it DOES make <main> the nearest
              scroll container, which silently kills every position:sticky
              inside the proposal viewer (sticky header + Live Total card). */}
          <main className={`flex-1 transition-[margin-left] duration-200 ${!isSharedView ? `overflow-y-auto ${sidebarCollapsed ? 'md:ml-14' : 'md:ml-60'} pt-14 md:pt-0` : ''}`}>
            <Routes>
              <Route path={config.app.routes.login} element={<Login />} />
              <Route path={config.app.routes.register} element={<Register />} />
              <Route 
                path={config.app.routes.home}
                element={
                  <PrivateRoute>
                    <Home />
                  </PrivateRoute>
                } 
              />
              <Route 
                path={config.app.routes.history}
                element={
                  <PrivateRoute>
                    <History />
                  </PrivateRoute>
                } 
              />
              <Route
                path="/calculator"
                element={
                  <PrivateRoute>
                    <Calculator />
                  </PrivateRoute>
                }
              />
              <Route
                path="/sales-comp-model"
                element={<SalesCompModel />}
              />
              <Route 
                path="/headshots"
                element={
                  <PrivateRoute>
                    <HeadshotsPage />
                  </PrivateRoute>
                } 
              />
              <Route 
                path="/mindfulness-programs"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <MindfulnessProgramManager />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              <Route 
                path="/admin"
                element={
                  <PrivateRoute>
                    <AdminDashboard />
                  </PrivateRoute>
                } 
              />
              <Route 
                path="/proposal/:id"
                element={
                  location.search.includes('shared=true') ? (
                    <ProposalTypeRouter />
                  ) : (
                    <PrivateRoute>
                      <ProposalTypeRouter />
                    </PrivateRoute>
                  )
                } 
              />
              <Route
                path="/p/:slug"
                element={<SlugResolver />}
              />
              <Route
                path="/r/:slug"
                element={<WorkhumanSlugResolver />}
              />
              <Route
                path="/shared/:id"
                element={<ProposalTypeRouter />}
              />
              <Route 
                path="/gallery/:token"
                element={<EmployeeGallery />}
              />
              <Route 
                path="/manager/:token"
                element={<ManagerGallery />}
              />
              <Route 
                path="/photographer/:token"
                element={<PhotographerDashboard />}
              />
              <Route 
                path="/photographer/:token/event/:eventId"
                element={<PhotographerEventManager />}
              />
              <Route
                path="/brochure"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <BrochurePage />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              <Route 
                path="/holiday-proposal"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <HolidayProposal />
                  </Suspense>
                }
              />
              <Route 
                path="/holiday-generic"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <HolidayProposal isGeneric={true} />
                  </Suspense>
                }
              />
              <Route 
                path="/holiday2025"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <HolidayProposal isGeneric={true} />
                  </Suspense>
                }
              />
              <Route 
                path="/holiday-page/:id"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <HolidayProposal />
                  </Suspense>
                }
              />
              <Route 
                path="/holiday-pages"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <HolidayPageManager />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              
              {/* Social Media Landing Pages - Public Routes */}
              <Route 
                path="/social-media/linkedin"
                element={
                  <SocialMediaPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SocialMediaProposal platform="linkedin" />
                    </Suspense>
                  </SocialMediaPageProvider>
                }
              />
              <Route 
                path="/social-media/meta"
                element={
                  <SocialMediaPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SocialMediaProposal platform="meta" />
                    </Suspense>
                  </SocialMediaPageProvider>
                }
              />
              {/* Social Media Landing Pages - Alternative Routes */}
              <Route 
                path="/social-media-pages/linkedin"
                element={
                  <SocialMediaPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SocialMediaProposal platform="linkedin" />
                    </Suspense>
                  </SocialMediaPageProvider>
                }
              />
              <Route 
                path="/social-media-pages/meta"
                element={
                  <SocialMediaPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SocialMediaProposal platform="meta" />
                    </Suspense>
                  </SocialMediaPageProvider>
                }
              />
              {/* Social Media Admin Manager */}
              <Route
                path="/sponsor-pages"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SponsorPagesManager />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              <Route 
                path="/social-media-pages"
                element={
                  <PrivateRoute>
                    <SocialMediaPageProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <SocialMediaPageManager />
                      </Suspense>
                    </SocialMediaPageProvider>
                  </PrivateRoute>
                }
              />
              {/* QR Code Signs Routes */}
              <Route
                path="/qr-code-signs"
                element={
                  <PrivateRoute>
                    <QRCodeSignProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <QRCodeSignManager />
                      </Suspense>
                    </QRCodeSignProvider>
                  </PrivateRoute>
                }
              />
              {/* Ops staffing dashboard (Pedro): ops-api checks the account is on the ops list */}
              <Route
                path="/ops"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <OpsDashboard />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Upcoming Events */}
              <Route
                path="/upcoming-events"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <UpcomingEvents />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Sales Intelligence */}
              <Route
                path="/sales-intelligence"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SalesIntelligence />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Entity Review (/education) */}
              <Route
                path="/education"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <EducationReview />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Workhuman 2026 */}
              <Route
                path="/workhuman"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <WorkhumanProject />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Workhuman Booth Designs */}
              <Route
                path="/workhuman/booth-designs"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <WorkhumanBoothDesigns />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Workhuman TV Content Loop — public, runs on booth TV */}
              <Route
                path="/workhuman-tv"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center bg-[#003756]">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <WorkhumanTVLoop />
                  </Suspense>
                }
              />
              {/* Workhuman Leads CRM */}
              <Route
                path="/workhuman-leads"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <WorkhumanLeads />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Legacy pre-event outreach queue. The post-event personal-note
                  queue at /personal-notes is now the single Rapid Outreach
                  surface — its filter (manual notes + assigned_to) supersedes
                  the old Tier-1A-only filter, which silently hid most of a
                  teammate's actionable leads (e.g. all Tier 1B + non-tiered
                  manual-noted ones). Redirect existing bookmarks rather than
                  surface a queue that misses their leads. WorkhumanOutreachQueue
                  is kept around in case we ever want to revive it. */}
              <Route
                path="/workhuman-leads/outreach"
                element={<Navigate to="/workhuman-leads/personal-notes" replace />}
              />
              {/* Workhuman Personal-Note Outreach queue — post-event, hand-written follow-ups */}
              <Route
                path="/workhuman-leads/personal-notes"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <WorkhumanPersonalNoteQueue />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Workhuman Booth — day-of dashboard for conference sign-ups */}
              <Route
                path="/workhuman-leads/booth"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <WorkhumanBooth />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Book a Call Landing Page — public (generic event inquiry) */}
              <Route
                path="/book-a-call"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLanding />
                  </Suspense>
                }
              />
              <Route
                path="/book-a-call/:id"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLanding />
                  </Suspense>
                }
              />
              {/* Carrier Wellness Funds one-pager — public marketing page, shareable link */}
              <Route
                path="/wellness-funds"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <WellnessFundsOnePager />
                  </Suspense>
                }
              />
              {/* SterlingRisk partner one-pager — personalized broker page */}
              <Route
                path="/partners/sterling"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <SterlingPartnerPage />
                  </Suspense>
                }
              />
              {/* Client experience pages (experiences/experiencePages.ts), e.g. /experiences/jpmorgan. */}
              <Route
                path="/experiences/:slug"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <ClientExperiencesPage />
                  </Suspense>
                }
              />
              {/* Broker partner pages (broker/brokerPartners.ts), e.g. /partners/sequoia.
                  /partners/sterling above is a static route, so it still wins. */}
              <Route
                path="/partners/:slug"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BrokerPartnerPage />
                  </Suspense>
                }
              />
              {/* Info-only variant of the same page — no booking, montage hero */}
              <Route
                path="/info"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLanding infoMode={true} />
                  </Suspense>
                }
              />
              <Route
                path="/info/:id"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLanding infoMode={true} />
                  </Suspense>
                }
              />
              {/* SANDBOX — spine-driven copy refresh of the book-a-call page.
                  Isolated routes so /book-a-call stays untouched while we
                  test and iterate on the new copy. */}
              <Route
                path="/book-a-call-refresh"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLandingRefresh />
                  </Suspense>
                }
              />
              <Route
                path="/book-a-call-refresh/:id"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLandingRefresh />
                  </Suspense>
                }
              />
              <Route
                path="/info-refresh"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLandingRefresh infoMode={true} />
                  </Suspense>
                }
              />
              {/* Legacy Workhuman Recharge paths — alias to the same page so
                  any links already in the wild (e.g. /r/ short links, old
                  outreach emails) keep resolving. */}
              <Route
                path="/workhuman/recharge"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLanding />
                  </Suspense>
                }
              />
              <Route
                path="/workhuman/recharge/:id"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BookACallLanding />
                  </Suspense>
                }
              />
              {/* Sign-Up Links Routes */}
              <Route
                path="/sign-up-links"
                element={
                  <PrivateRoute>
                    <SignUpLinkProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <SignUpLinkManager />
                      </Suspense>
                    </SignUpLinkProvider>
                  </PrivateRoute>
                }
              />
              <Route
                path="/client-emails"
                element={
                  <PrivateRoute>
                    <ClientEmailProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <ClientEmailManager />
                      </Suspense>
                    </ClientEmailProvider>
                  </PrivateRoute>
                }
              />
              <Route
                path="/invoices"
                element={
                  <PrivateRoute>
                    <InvoiceProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <InvoiceManager />
                      </Suspense>
                    </InvoiceProvider>
                  </PrivateRoute>
                }
              />
              {/* Site Chat: answer website visitors (the website checks the staff list) */}
              <Route
                path="/site-chat"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SiteChatManager />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Pro Agreements */}
              <Route
                path="/pro-agreements"
                element={
                  <PrivateRoute>
                    <ProAgreementProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <ProAgreementManager />
                      </Suspense>
                    </ProAgreementProvider>
                  </PrivateRoute>
                }
              />
              {/* Users Management (master account only - component handles access control) */}
              <Route
                path="/users"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <UsersManagement />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              {/* Public signing page (no auth) */}
              <Route
                path="/sign/:slug"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <ProAgreementSigning />
                  </Suspense>
                }
              />
              <Route
                path="/qr-code-sign/:id"
                element={
                  <QRCodeSignProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <QRCodeSignDisplay />
                    </Suspense>
                  </QRCodeSignProvider>
                }
              />
              {/* Surveys */}
              <Route
                path="/surveys"
                element={
                  <PrivateRoute>
                    <SurveyProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <SurveyManager />
                      </Suspense>
                    </SurveyProvider>
                  </PrivateRoute>
                }
              />
              <Route
                path="/survey/:id"
                element={
                  <SurveyProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SurveyDisplay />
                    </Suspense>
                  </SurveyProvider>
                }
              />
              {/* Dev Tasks (internal admin tool) */}
              <Route
                path="/dev-tasks"
                element={
                  <PrivateRoute>
                    <DevTaskProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <DevTaskManager />
                      </Suspense>
                    </DevTaskProvider>
                  </PrivateRoute>
                }
              />
              <Route
                path="/survey-results/:token"
                element={
                  <SurveyProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SurveyResultsPublic />
                    </Suspense>
                  </SurveyProvider>
                }
              />
              <Route
                path="/brochures/:name"
                element={
                  location.search.includes('shared=true') ? (
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <PDFViewer />
                    </Suspense>
                  ) : (
                    <PrivateRoute>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <PDFViewer />
                      </Suspense>
                    </PrivateRoute>
                  )
                }
              />
              
              {/* Generic Landing Pages Routes */}
              <Route 
                path="/generic-landing-pages"
                element={
                  <PrivateRoute>
                    <GenericLandingPageProvider>
                      <Suspense fallback={
                        <div className="min-h-screen flex items-center justify-center">
                          <LoadingSpinner size="large" />
                        </div>
                      }>
                        <GenericLandingPageManager />
                      </Suspense>
                    </GenericLandingPageProvider>
                  </PrivateRoute>
                }
              />
              <Route
                path="/corporatepartnerships"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <GenericLandingPage isGeneric={true} />
                  </Suspense>
                }
              />
              <Route
                path="/2026-plan"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <Plan2026 />
                  </Suspense>
                }
              />
              <Route
                path="/2026-plan-ml"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <Plan2026ML />
                  </Suspense>
                }
              />
              <Route
                path="/broker-plan"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BrokerPlan />
                  </Suspense>
                }
              />
              <Route
                path="/cle"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <CLELandingPage />
                  </Suspense>
                }
              />
              {/* CLE accredited ONLY in NY (default /cle), FL, PA. CA/TX removed —
                  we are not accredited there, so those pages made a false claim. */}
              {['PA','FL'].map((st) => (
                <Route
                  key={st}
                  path={`/cle/${st.toLowerCase()}`}
                  element={
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <CLELandingPage stateCode={st} />
                    </Suspense>
                  }
                />
              ))}
              <Route
                path="/195-nassau"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <NassauBudgetReview />
                  </Suspense>
                }
              />
              <Route
                path="/lower-pyne"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <LowerPyneDashboard />
                  </Suspense>
                }
              />
              <Route
                path="/draftkings"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <DraftKingsReport />
                  </Suspense>
                }
              />
              <Route
                path="/draftkings-report"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <DraftKingsReport />
                  </Suspense>
                }
              />
              <Route
                path="/draftkings-lv"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <DraftKingsLVReport />
                  </Suspense>
                }
              />
              <Route
                path="/draftkings/lv"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <DraftKingsLVReport />
                  </Suspense>
                }
              />
              <Route
                path="/draftkings-spend"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <DraftKingsSpendReport />
                  </Suspense>
                }
              />
              <Route
                path="/draftkings/spend"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <DraftKingsSpendReport />
                  </Suspense>
                }
              />
              <Route
                path="/bisnow"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BisnowReport />
                  </Suspense>
                }
              />
              <Route
                path="/bisnow-report"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <BisnowReport />
                  </Suspense>
                }
              />
              <Route
                path="/kepler"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <KeplerReport />
                  </Suspense>
                }
              />
              <Route
                path="/kepler-report"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <KeplerReport />
                  </Suspense>
                }
              />
              <Route
                path="/yw3"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <YW3OnePager />
                  </Suspense>
                }
              />
              <Route
                path="/aacsb"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <AACSBOnePager />
                  </Suspense>
                }
              />
              {/* The sponsor deck: its own link for organizers to send their
                  sponsors, the organizer's preview link (sample prices and
                  notes, no sign-in), and a staff-only preview under the
                  partner page. */}
              <Route
                path="/lounge/preview/:previewToken"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <SponsorDeck />
                  </Suspense>
                }
              />
              <Route
                path="/lounge/:token"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <SponsorDeck />
                  </Suspense>
                }
              />
              <Route
                path="/sponsor/:slug/deck"
                element={
                  <PrivateRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <SponsorDeck />
                    </Suspense>
                  </PrivateRoute>
                }
              />
              <Route
                path="/sponsor/:slug"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <SponsorOnePager />
                  </Suspense>
                }
              />
              {/* Temporary preview route for the proposal-viewer redesign.
                  Remove once the real viewers are migrated. */}
              <Route
                path="/redesign-preview"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <RedesignPreview />
                  </Suspense>
                }
              />
              {/* Staff-only library manager for V2 GalleryCard media. Reads /
                  writes the proposal_gallery table + proposal-gallery storage
                  bucket created by migration 20260513000001. */}
              <Route
                path="/proposal-gallery-admin"
                element={
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center">
                      <LoadingSpinner size="large" />
                    </div>
                  }>
                    <ProposalGalleryAdmin />
                  </Suspense>
                }
              />
              <Route
                path="/generic-landing-page/:id"
                element={
                  <GenericLandingPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <GenericLandingPage />
                    </Suspense>
                  </GenericLandingPageProvider>
                }
              />
              <Route
                path="/conference/:token"
                element={
                  <GenericLandingPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <ConferenceOnePager />
                    </Suspense>
                  </GenericLandingPageProvider>
                }
              />
              <Route
                path="/conference"
                element={
                  <GenericLandingPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <ConferenceOnePager />
                    </Suspense>
                  </GenericLandingPageProvider>
                }
              />
              <Route
                path="/menu/:token"
                element={
                  <GenericLandingPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <ServiceMenuPage />
                    </Suspense>
                  </GenericLandingPageProvider>
                }
              />
              <Route
                path="/menu"
                element={
                  <GenericLandingPageProvider>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center">
                        <LoadingSpinner size="large" />
                      </div>
                    }>
                      <ServiceMenuPage />
                    </Suspense>
                  </GenericLandingPageProvider>
                }
              />

              {/* Custom URL Routes */}
              <Route
                path="/:client/:type/:slug"
                element={
                  <CustomUrlResolver>
                    <div>Redirecting...</div>
                  </CustomUrlResolver>
                }
              />
              
              <Route path="*" element={<Navigate to={config.app.routes.home} replace />} />
            </Routes>
          </main>
        </div>
        </HolidayPageProvider>
      </ProposalProvider>
    </AuthProvider>
  );
}

export default App;