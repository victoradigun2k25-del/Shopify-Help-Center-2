import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Category } from './pages/Category';
import { Article } from './pages/Article';
import { Admin } from './pages/Admin';
import { TicketChatPage } from './pages/TicketChatPage';
import { Layout } from './components/Layout';
import { StorageService } from './services/storage';
import { DBService } from './services/supabase';
import { UserSession } from './types';
import { DEFAULT_LOGO } from './constants';

const App: React.FC = () => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [logo, setLogo] = useState<string>(DEFAULT_LOGO);

  useEffect(() => {
    const init = async () => {
        // 1. Check Admin Local Session
        const adminSession = StorageService.getAdminSession();
        if (adminSession) {
            setUser(adminSession);
        } else {
            // 2. Check for Manual User Session first (The pre-verified path)
            const manualSession = StorageService.getUserSession();
            if (manualSession) {
                setUser(manualSession);
            } else {
                // 3. Fallback to Supabase Auth
                const sbUser = await DBService.getCurrentUser();
                if (sbUser && sbUser.email) {
                    const session: UserSession = {
                        email: sbUser.email,
                        role: 'user',
                        isAuthenticated: true
                    };
                    StorageService.setUserSession(session);
                    setUser(session);
                }
            }
        }

        // Load Logo
        const storedLogo = StorageService.getLogo();
        if(storedLogo) {
            setLogo(storedLogo);
        }

        setLoading(false);
    };

    init();

    // Listen for Auth Changes
    const { data: { subscription } } = DBService.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' && session?.user?.email) {
             const userSession: UserSession = {
                 email: session.user.email,
                 role: 'user',
                 isAuthenticated: true
             };
             StorageService.setUserSession(userSession);
             setUser(userSession);
             setLoading(false);
        } else if (event === 'SIGNED_OUT') {
             StorageService.clearUserSession();
             setUser(null);
        }
    });

    return () => {
        subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return <div className="h-screen flex items-center justify-center bg-[#f6f6f7]">Loading...</div>;
  }

  return (
    <HashRouter>
      <Routes>
        {/* Login Route */}
        <Route 
          path="/login" 
          element={
            user ? <Navigate to={user.role === 'admin' ? '/admin' : '/'} /> : <Login setUser={setUser} logo={logo} />
          } 
        />

        {/* Admin Route */}
        <Route
          path="/admin"
          element={
            user && user.role === 'admin' ? (
              <Admin user={user} setUser={setUser} logo={logo} setLogo={setLogo} />
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        {/* User Routes (Wrapped in Layout) */}
        <Route
          path="/*"
          element={
            user ? (
              <Layout user={user} setUser={setUser} logo={logo}>
                <Routes>
                  <Route path="/" element={<Home user={user} />} />
                  <Route path="/category/:id" element={<Category />} />
                  <Route path="/article/:id" element={<Article />} />
                  <Route path="/ticket/:ticketId" element={<TicketChatPage user={user} />} />
                  <Route path="*" element={<Navigate to="/" />} />
                </Routes>
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />
      </Routes>
    </HashRouter>
  );
};

export default App;