import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext.js';
import { useEffect, useRef, useState } from 'react';

const REPO_URL = 'https://github.com/omanshchoudhary/rasbur';
const NPM_URL = 'https://www.npmjs.com/org/rasbur';
const REPO_API = 'https://api.github.com/repos/omanshchoudhary/rasbur';
const COFFEE_URL = 'https://buymeacoffee.com/omanshchoudhary';
const STARS_KEY = 'rasbur-stars';
const HOME_TITLE = 'Rasbur: decode a string without knowing the format';

const PAGE_TITLES: Record<string, string> = {
    '/decode': 'Workspace',
    '/compare': 'Compare',
    '/history': 'History',
    '/docs': 'API docs',
    '/about': 'About',
    '/privacy': 'Privacy',
    '/terms': 'Terms',
    '/login': 'Sign in',
    '/auth/callback': 'Signing in',
    '/settings/profile': 'Profile',
    '/settings/api-keys': 'API keys',
};

function pageTitle(pathname: string): string {
    if (pathname === '/') return HOME_TITLE;
    const page = pathname.startsWith('/s/')
        ? 'Shared result'
        : (PAGE_TITLES[pathname] ?? 'Not found');
    return `${page} · Rasbur`;
}

type NavItem = {
    to: string;
    label: string;
    auth?: boolean;
};

const NAV_ITEMS: NavItem[] = [
    { to: '/decode', label: 'Workspace' },
    { to: '/compare', label: 'Compare', auth: true },
    { to: '/history', label: 'History', auth: true },
    { to: '/docs', label: 'Docs' },
    { to: '/about', label: 'About' },
];

function useStars() {
    const [stars, setStars] = useState<number | null>(() => {
        const cached = sessionStorage.getItem(STARS_KEY);
        return cached === null ? null : Number(cached);
    });

    useEffect(() => {
        if (stars !== null) return;
        const controller = new AbortController();
        fetch(REPO_API, { signal: controller.signal })
            .then((res) => (res.ok ? res.json() : null))
            .then((data: { stargazers_count?: unknown } | null) => {
                if (typeof data?.stargazers_count !== 'number') return;
                sessionStorage.setItem(STARS_KEY, String(data.stargazers_count));
                setStars(data.stargazers_count);
            })
            .catch(() => {});
        return () => controller.abort();
    }, [stars]);

    return stars;
}

function GitHubMark() {
    return (
        <svg className="sh-btn-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path
                fill="currentColor"
                d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
            />
        </svg>
    );
}

function NpmIcon() {
    return (
        <svg className="sh-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
                fill="currentColor"
                d="M1.763 0C.786 0 0 .786 0 1.763v20.474C0 23.214.786 24 1.763 24h20.474c.977 0 1.763-.786 1.763-1.763V1.763C24 .786 23.214 0 22.237 0zM5.13 5.323l13.837.019-.009 13.836h-3.464l.01-10.382h-3.456L12.04 19.17H5.113z"
            />
        </svg>
    );
}

function HeartIcon() {
    return (
        <svg className="sh-btn-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path
                fill="currentColor"
                d="M7.655 14.916v-.001h-.002l-.006-.003-.018-.01a22.066 22.066 0 0 1-3.744-2.584C2.045 10.731 0 8.35 0 5.5 0 2.836 2.086 1 4.25 1 5.797 1 7.153 1.802 8 3.02 8.847 1.802 10.203 1 11.75 1 13.914 1 16 2.836 16 5.5c0 2.85-2.044 5.231-3.886 6.818a22.094 22.094 0 0 1-3.433 2.414 7.152 7.152 0 0 1-.31.17l-.018.01-.008.004a.75.75 0 0 1-.69 0Z"
            />
        </svg>
    );
}

function initials(name: string) {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

export default function AppLayout() {
    // Getting context about User state
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const userMenuRef = useRef<HTMLDivElement>(null);
    const stars = useStars();

    const visibleItems = NAV_ITEMS.filter((item) => !item.auth || isAuthenticated);

    useEffect(() => {
        document.title = pageTitle(location.pathname);
    }, [location.pathname]);

    useEffect(() => {
        setIsMenuOpen(false);
        setIsUserMenuOpen(false);

        if (!location.hash) return;
        const target = document.getElementById(location.hash.slice(1));
        if (!target) return;
        const timer = window.setTimeout(() => target.scrollIntoView({ block: 'start' }), 60);
        return () => window.clearTimeout(timer);
    }, [location.pathname, location.hash]);

    useEffect(() => {
        if (!isUserMenuOpen) return;

        function onPointerDown(event: MouseEvent) {
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setIsUserMenuOpen(false);
            }
        }

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') setIsUserMenuOpen(false);
        }

        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isUserMenuOpen]);

    function handleSignOut() {
        setIsUserMenuOpen(false);
        logout();
        navigate('/');
    }

    return (
        <div className="sh">
            <header className="sh-header">
                <div className="sh-header-inner">
                    <NavLink to="/" className="sh-brand" aria-label="Rasbur home">
                        rasbur
                    </NavLink>

                    <nav className="sh-nav" aria-label="Main">
                        {visibleItems.map((item) => (
                            <NavLink key={item.to} to={item.to} className="sh-nav-link">
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>

                    <div className="sh-actions">
                        <a className="sh-btn" href={NPM_URL} target="_blank" rel="noreferrer">
                            <NpmIcon />
                            npm
                        </a>
                        <a
                            className="sh-btn sh-btn--sponsor"
                            href={COFFEE_URL}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <HeartIcon />
                            Sponsor
                        </a>
                        <a
                            className="sh-btn sh-btn--split"
                            href={REPO_URL}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={
                                stars === null ? 'Star on GitHub' : `Star on GitHub, ${stars} stars`
                            }
                        >
                            <span className="sh-btn-part">
                                <GitHubMark />
                                Star
                            </span>
                            {stars !== null && (
                                <span className="sh-btn-part sh-btn-count">{stars}</span>
                            )}
                        </a>

                        {isAuthenticated && user ? (
                            <div className="sh-user" ref={userMenuRef}>
                                <button
                                    type="button"
                                    className="sh-user-button"
                                    aria-haspopup="menu"
                                    aria-expanded={isUserMenuOpen}
                                    onClick={() => setIsUserMenuOpen((open) => !open)}
                                >
                                    {user.avatar ? (
                                        <img className="sh-avatar" src={user.avatar} alt="" />
                                    ) : (
                                        <span className="sh-avatar sh-avatar--initials">
                                            {initials(user.name)}
                                        </span>
                                    )}
                                    <span className="sh-user-name">{user.name}</span>
                                </button>

                                {isUserMenuOpen && (
                                    <div className="sh-user-menu" role="menu">
                                        <div className="sh-user-meta">
                                            <span className="sh-user-meta-name">{user.name}</span>
                                            <span className="sh-user-meta-email">{user.email}</span>
                                        </div>
                                        <NavLink
                                            to="/settings/profile"
                                            className="sh-user-item"
                                            role="menuitem"
                                        >
                                            Profile
                                        </NavLink>
                                        <NavLink
                                            to="/settings/api-keys"
                                            className="sh-user-item"
                                            role="menuitem"
                                        >
                                            API keys
                                        </NavLink>
                                        <button
                                            type="button"
                                            className="sh-user-item sh-user-item--button"
                                            role="menuitem"
                                            onClick={handleSignOut}
                                        >
                                            Sign out
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <NavLink to="/login" className="sh-sign-in">
                                Sign in
                            </NavLink>
                        )}

                        <button
                            type="button"
                            className="sh-menu-toggle"
                            aria-expanded={isMenuOpen}
                            aria-controls="sh-mobile-nav"
                            onClick={() => setIsMenuOpen((open) => !open)}
                        >
                            {isMenuOpen ? 'Close' : 'Menu'}
                        </button>
                    </div>
                </div>

                {isMenuOpen && (
                    <nav id="sh-mobile-nav" className="sh-mobile-nav" aria-label="Main">
                        {visibleItems.map((item) => (
                            <NavLink key={item.to} to={item.to} className="sh-mobile-link">
                                {item.label}
                            </NavLink>
                        ))}
                        <a
                            className="sh-mobile-link"
                            href={REPO_URL}
                            target="_blank"
                            rel="noreferrer"
                        >
                            {stars === null ? 'GitHub' : `GitHub (${stars} stars)`}
                        </a>
                        <a
                            className="sh-mobile-link"
                            href={NPM_URL}
                            target="_blank"
                            rel="noreferrer"
                        >
                            npm
                        </a>
                        <a
                            className="sh-mobile-link"
                            href={COFFEE_URL}
                            target="_blank"
                            rel="noreferrer"
                        >
                            Sponsor
                        </a>
                    </nav>
                )}
            </header>

            <div className="sh-content">
                <Outlet />
            </div>

            <footer className="sh-footer">
                <div className="sh-footer-inner">
                    <p className="sh-footer-text">
                        Rasbur is free and open source under the MIT license. If it saves you time,{' '}
                        <a className="sh-coffee" href={COFFEE_URL} target="_blank" rel="noreferrer">
                            buy me a coffee
                        </a>
                        .
                    </p>
                    <div className="sh-footer-links">
                        <a href={REPO_URL} target="_blank" rel="noreferrer">
                            GitHub
                        </a>
                        <a
                            href="https://www.npmjs.com/package/@rasbur/decoders"
                            target="_blank"
                            rel="noreferrer"
                        >
                            @rasbur/decoders
                        </a>
                        <a
                            href="https://www.npmjs.com/package/@rasbur/mcp"
                            target="_blank"
                            rel="noreferrer"
                        >
                            @rasbur/mcp
                        </a>
                        <NavLink to="/privacy">Privacy</NavLink>
                        <NavLink to="/terms">Terms</NavLink>
                    </div>
                </div>
            </footer>
        </div>
    );
}
