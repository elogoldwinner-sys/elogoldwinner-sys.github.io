import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { AdminNotificationsProvider } from './contexts/AdminNotificationsContext';
import { GuestProgressProvider } from './contexts/GuestProgressContext';
import { Header } from './components/layout/Header';
import { AnnouncementBar } from './components/layout/AnnouncementBar';
import { HeroMediaBanner } from './components/layout/HeroMediaBanner';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { DashboardPage } from './pages/DashboardPage';
import { LibraryPage } from './pages/LibraryPage';
import { GamePickerPage } from './pages/GamePickerPage';
import { GameShell } from './components/games/GameShell';
import { CreateContentPage } from './pages/CreateContentPage';
import { MyGamesPage } from './pages/MyGamesPage';
import { EditContentPage } from './pages/EditContentPage';
import { TeacherClassesPage } from './pages/TeacherClassesPage';
import { AdminPage } from './pages/AdminPage';
import { AdminChatPage } from './pages/AdminChatPage';
import { JoinClassPage } from './pages/JoinClassPage';
import { EscapeRoomsPage } from './pages/EscapeRoomsPage';
import { MyEscapeRoomsPage } from './pages/MyEscapeRoomsPage';
import { CreateEscapeRoomPage } from './pages/CreateEscapeRoomPage';
import { EditEscapeRoomPage } from './pages/EditEscapeRoomPage';
import { EscapeRoomPlayPage } from './pages/EscapeRoomPlayPage';
import { ConsentGate } from './components/auth/ConsentGate';
import { InstallDock } from './components/common/InstallDock';
import { useLocation } from 'react-router-dom';
import { HuntEntryPage, HuntRoomPage } from './pages/HuntRoomPage';
import { CritterEntryPage, CritterRoomPage } from './pages/CritterRoomPage';

import { loadRemoteStoreItems } from './features/avatar/remoteCatalog';

/** After a new deploy an open tab still points at deleted chunk files: reload once to pick up the new build. */
function lazyRetry<T extends { default: React.ComponentType<any> }>(load: () => Promise<T>) {
  return lazy(() =>
    load().then(
      (m) => { try { sessionStorage.removeItem('chunk-reload'); } catch { /* ignore */ } return m; },
      (err) => {
        let again = false;
        try { again = sessionStorage.getItem('chunk-reload') === '1'; if (!again) sessionStorage.setItem('chunk-reload', '1'); } catch { /* ignore */ }
        if (!again) { window.location.reload(); return new Promise<T>(() => {}); }
        throw err;
      },
    ),
  );
}
const AvatarPage = lazyRetry(() => import('./pages/AvatarPage').then((m) => ({ default: m.AvatarPage })));
const StoreAdminPage = lazyRetry(() => import('./pages/StoreAdminPage').then((m) => ({ default: m.StoreAdminPage })));
const MonsterQuestPage = lazyRetry(() => import('./features/monsterQuest/MonsterQuestPage').then((m) => ({ default: m.MonsterQuestPage })));
const TeacherSubjectsPage = lazyRetry(() => import('./features/subjects/TeacherSubjectsPage').then((m) => ({ default: m.TeacherSubjectsPage })));
const AdminSubjectsPage = lazyRetry(() => import('./features/subjects/AdminSubjectsPage').then((m) => ({ default: m.AdminSubjectsPage })));
const StorePage = lazyRetry(() => import('./pages/StorePage').then((m) => ({ default: m.StorePage })));
const pageFallback = <p className="p-10 text-center text-muted-foreground">{tr('Loading...')}</p>;
import './i18n/config';
import { Takeover } from './components/common/Takeover';

import { tr } from './i18n/tr';
/** The install pill floats over the bottom of the screen, so it must not sit on top of answer buttons while a game is being played. */
function InstallDockGate() {
  const { pathname } = useLocation();
  const playing = /^\/(play\/[^/]+\/[^/]+|escape-room\/[^/]+|hunt\/[^/]+|critter\/[^/]+|monster-quest)/.test(pathname) && !pathname.startsWith('/escape-room/edit/');
  if (playing) return null;
  return <InstallDock />;
}

export default function App() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('ar') ? 'ar' : 'en';
  // Items an admin added in the Style Store admin page
  useEffect(() => {
    void loadRemoteStoreItems();
  }, []);
  return (
    <AuthProvider>
      <AdminNotificationsProvider>
      <GuestProgressProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <div key={lang} className="min-h-screen bg-background">
            <AnnouncementBar />
            <Header />
            <HeroMediaBanner />
            <main>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/library" element={<LibraryPage />} />
                <Route path="/play/:setId" element={<ConsentGate><GamePickerPage /></ConsentGate>} />
                <Route path="/play/:setId/:gameKey" element={<ConsentGate><GameShell /></ConsentGate>} />
                <Route path="/hunt" element={<Takeover><ConsentGate><HuntEntryPage /></ConsentGate></Takeover>} />
                <Route path="/hunt/:code" element={<Takeover><ConsentGate><HuntRoomPage /></ConsentGate></Takeover>} />
                <Route path="/critter" element={<ConsentGate><CritterEntryPage /></ConsentGate>} />
                <Route path="/critter/:code" element={<ConsentGate><CritterRoomPage /></ConsentGate>} />
                <Route path="/monster-quest/*" element={<ConsentGate><Suspense fallback={pageFallback}><MonsterQuestPage /></Suspense></ConsentGate>} />
                <Route path="/avatar" element={<Suspense fallback={pageFallback}><AvatarPage /></Suspense>} />
                <Route path="/store" element={<Suspense fallback={pageFallback}><StorePage /></Suspense>} />
                <Route
                  path="/admin/store"
                  element={
                    <ProtectedRoute roles={['admin']}>
                      <Suspense fallback={pageFallback}><StoreAdminPage /></Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route path="/join" element={<JoinClassPage />} />
                <Route path="/escape-rooms" element={<EscapeRoomsPage />} />
                <Route path="/escape-room/:roomId" element={<ConsentGate><EscapeRoomPlayPage /></ConsentGate>} />
                <Route path="/teacher/create-escape-room" element={
                  <ProtectedRoute roles={['teacher']}><CreateEscapeRoomPage /></ProtectedRoute>
                } />
                <Route path="/teacher/my-escape-rooms" element={
                  <ProtectedRoute roles={['teacher']}><MyEscapeRoomsPage /></ProtectedRoute>
                } />
                <Route path="/escape-room/edit/:roomId" element={
                  <ProtectedRoute roles={['teacher', 'admin']}><EditEscapeRoomPage /></ProtectedRoute>
                } />

                <Route path="/dashboard" element={
                  <ProtectedRoute><DashboardPage /></ProtectedRoute>
                } />
                <Route path="/teacher/create" element={
                  <ProtectedRoute roles={['teacher']}><CreateContentPage /></ProtectedRoute>
                } />
                <Route path="/teacher/my-games" element={
                  <ProtectedRoute roles={['teacher']}><MyGamesPage /></ProtectedRoute>
                } />
                <Route path="/teacher/edit/:setId" element={
                  <ProtectedRoute roles={['teacher', 'admin']}><EditContentPage /></ProtectedRoute>
                } />
                <Route path="/teacher/classes" element={
                  <ProtectedRoute roles={['teacher']}><TeacherClassesPage /></ProtectedRoute>
                } />
                <Route path="/teacher/subjects" element={
                  <ProtectedRoute roles={['teacher']}><Suspense fallback={pageFallback}><TeacherSubjectsPage /></Suspense></ProtectedRoute>
                } />
                <Route path="/admin/subjects" element={
                  <ProtectedRoute roles={['admin']}><Suspense fallback={pageFallback}><AdminSubjectsPage /></Suspense></ProtectedRoute>
                } />
                <Route path="/admin" element={
                  <ProtectedRoute roles={['admin']}><AdminPage /></ProtectedRoute>
                } />
                <Route path="/admin/chat" element={
                  <ProtectedRoute roles={['admin']}><AdminChatPage /></ProtectedRoute>
                } />
              </Routes>
            </main>
          </div>
          <InstallDockGate />
        </BrowserRouter>
      </GuestProgressProvider>
      </AdminNotificationsProvider>
    </AuthProvider>
  );
}
