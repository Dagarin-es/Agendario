import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import { AppShell } from "./components/AppShell";
import { RemindersPage } from "./pages/Reminders";
import { NotesPage } from "./pages/Notes";
import { ProjectDetailPage, ProjectsPage } from "./pages/Projects";
import { ServerSetup } from "./pages/ServerSetup";
import { getServer, isApp, isLite, setServer } from "./lib/platform";
import { CallLogPage } from "./pages/CallLog";
import { HistoryPage } from "./pages/History";
import { TrashPage } from "./pages/Trash";
import { SettingsPage } from "./pages/Settings";
import { Layout } from "./components/Layout";
import { VaultHost } from "./components/Vault";
import { SESSION_EXPIRED_EVENT, setExpired, useLogout, useMe } from "./lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { ContactDetailPage } from "./pages/ContactDetail";
import { ContactFormPage } from "./pages/ContactForm";
import { ContactListPage } from "./pages/ContactList";
import { DuplicatesPage } from "./pages/Duplicates";
import { MergePage } from "./pages/Merge";
import { ImportPage } from "./pages/Import";
import { TagsPage } from "./pages/Tags";
import { LoginPage } from "./pages/Login";
import { UpcomingPage } from "./pages/Upcoming";
import { GiftsPage } from "./pages/Gifts";
import { RemoteListPage, WishListFormPage, WishListPage } from "./components/Wishes";
import { ShareGiftPage } from "./pages/ShareGift";
import { ShareMapsPage } from "./pages/ShareMaps";
import { ShareProfilePage } from "./pages/ShareProfile";
import { CallNotePage } from "./pages/CallNote";
import { ShareImagePage } from "./pages/ShareImage";
import { UnknownCallPage } from "./pages/UnknownCall";

import { WizardHost } from "./components/Wizard";
import { PermissionHost } from "./components/Permissions";
import { SimChoiceHost } from "./components/SimChoice";

export function App() {
  const [server, setServerState] = useState(getServer());
  const { data: me, isLoading } = useMe(!isApp || !!server);
  const logout = useLogout();
  const qc = useQueryClient();
  useEffect(() => {
    const on = (e: Event) => {
      setExpired((e as CustomEvent<string>).detail);
      qc.setQueryData(["me"], null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, on);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, on);
  }, [qc]);
  // «Cambiar de servidor» (menú de usuario o pantalla de entrada): no toca nada hasta confirmar
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    const on = () => setChanging(true);
    window.addEventListener("agendario-change-server", on);
    return () => window.removeEventListener("agendario-change-server", on);
  }, []);
  if (isApp && !server) return <ServerSetup onDone={() => setServerState(getServer())} />;
  if (isApp && changing) {
    return (
      <ServerSetup
        current={server}
        onCancel={() => setChanging(false)}
        onChange={async (base) => { if (me) await logout(); setServer(base); }}
        onDone={() => window.location.reload()}
      />
    );
  }
  // Lite no tiene entrada: mientras se recupera lo guardado al abrir, se espera (si no, asomaba el inicio de sesión)
  if (isLite && !me) return <div className="p-8 text-center text-slate-500">Abriendo tu agenda…</div>;
  if (isLoading) return <div className="p-8 text-center text-slate-500">Cargando…</div>;
  if (!me) return <LoginPage />;

  return (
    <>
    {!isLite && <VaultHost />}
    {!isLite && <WizardHost />}
    {isApp && <PermissionHost />}
    {isApp && <SimChoiceHost />}
    <Routes>
      <Route element={isApp ? <AppShell /> : <Layout />}>
        <Route index element={<ContactListPage />} />
        <Route path="contacts/new" element={<ContactFormPage />} />
        <Route path="contacts/:id" element={<ContactDetailPage />} />
        <Route path="contacts/:id/edit" element={<ContactFormPage />} />
        <Route path="contacts/:id/llamada/:callId" element={<CallNotePage />} />
        <Route path="upcoming" element={<UpcomingPage />} />
        <Route path="gifts" element={<GiftsPage />} />
        <Route path="gifts/lists/new" element={<WishListFormPage />} />
        <Route path="gifts/lists/:id" element={<WishListPage />} />
        <Route path="gifts/lists/:id/edit" element={<WishListFormPage />} />
        <Route path="gifts/remote" element={<RemoteListPage />} />
        <Route path="reminders" element={<RemindersPage />} />
        <Route path="notes" element={<NotesPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:id" element={<ProjectDetailPage />} />
        {isApp && <Route path="call-log" element={<CallLogPage />} />}
        <Route path="share-gift" element={<ShareGiftPage />} />
        <Route path="share-place" element={<ShareMapsPage />} />
        <Route path="share-profile" element={<ShareProfilePage />} />
        <Route path="share-image" element={<ShareImagePage />} />
        <Route path="unknown-call/:id" element={<UnknownCallPage />} />
        <Route path="tags" element={<TagsPage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="duplicates" element={<DuplicatesPage />} />
        <Route path="duplicates/merge" element={<MergePage />} />
        <Route path="contacts/:id/history" element={<HistoryPage />} />
        <Route path="trash" element={<TrashPage />} />
        <Route path="menu" element={<Navigate to="/?menu=1" replace />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </>
  );
}
