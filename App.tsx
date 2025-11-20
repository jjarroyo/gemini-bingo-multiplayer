import React from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import AdminPanel from './pages/AdminPanel';
import PlayerView from './pages/PlayerView';
import { Toaster } from 'react-hot-toast';
import LandingPage from './pages/LandingPage';

const App: React.FC = () => {
    return (
        <div className="h-full w-full bg-slate-900 text-slate-100">
            <HashRouter>
                <Routes>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/admin" element={<AdminPanel />} />
                    <Route path="/play" element={<PlayerView />} />
                </Routes>
            </HashRouter>
            <Toaster
                position="top-right"
                toastOptions={{
                    style: {
                        background: '#334155',
                        color: '#fff',
                    },
                }}
            />
        </div>
    );
};

export default App;
