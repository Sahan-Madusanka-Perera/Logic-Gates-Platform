import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ErrorBoundary } from './ErrorBoundary';
import { Layout } from './Layout';

const HomePage = lazy(() => import('@/pages/HomePage'));
const SolvePage = lazy(() => import('@/pages/SolvePage'));
const KMapPage = lazy(() => import('@/pages/KMapPage'));
const LawsPage = lazy(() => import('@/pages/LawsPage'));
const StartPage = lazy(() => import('@/pages/StartPage'));
const LearnPage = lazy(() => import('@/pages/LearnPage'));
const LessonPage = lazy(() => import('@/pages/LessonPage'));
const LabPage = lazy(() => import('@/pages/LabPage'));
const PracticePage = lazy(() => import('@/pages/PracticePage'));
const PracticeSessionPage = lazy(() => import('@/pages/PracticeSessionPage'));
const ExamPage = lazy(() => import('@/pages/ExamPage'));
const DiagnosticPage = lazy(() => import('@/pages/DiagnosticPage'));
const ProgressPage = lazy(() => import('@/pages/ProgressPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

/** Page counts, only on the live site: on a developer's machine the script does not exist. */
const live = import.meta.env.PROD && typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname);
const Analytics = live ? lazy(() => import('@vercel/analytics/react').then((m) => ({ default: m.Analytics }))) : null;

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
      <ErrorBoundary>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="start" element={<StartPage />} />
            <Route path="solve" element={<SolvePage />} />
            <Route path="kmap" element={<KMapPage />} />
            <Route path="laws" element={<LawsPage />} />
            <Route path="lab/expression" element={<Navigate to="/solve" replace />} />
            <Route path="lab/kmap" element={<Navigate to="/kmap" replace />} />
            <Route path="learn" element={<LearnPage />} />
            <Route path="learn/:moduleId" element={<LessonPage />} />
            <Route path="lab" element={<LabPage />} />
            <Route path="lab/:tool" element={<LabPage />} />
            <Route path="practice" element={<PracticePage />} />
            <Route path="practice/session" element={<PracticeSessionPage />} />
            <Route path="exam" element={<ExamPage />} />
            <Route path="diagnostic" element={<DiagnosticPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ErrorBoundary>
      {Analytics && (
        <Suspense fallback={null}>
          <Analytics beforeSend={(e) => ({ ...e, url: e.url.split('?')[0] as string })} />
        </Suspense>
      )}
    </BrowserRouter>
  );
}
