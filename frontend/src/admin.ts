import './dashboard.css';
import './openai-theme.css';
import { supaClient } from './api/supa-client.js';
import { store } from './lib/store.js';
import { initOpenAITheme } from './lib/theme.js';
import * as AdminUsers from './views/AdminUsers.js';
import * as AdminAudit from './views/AdminAudit.js';
import * as AdminCompany from './views/AdminCompany.js';
import * as AdminInvitations from './views/AdminInvitations.js';
import * as AdminWhitelist from './views/AdminWhitelist.js';
import * as AdminKnowledge from './views/AdminKnowledge.js';
import { initAdminWeeklyDashboard, bindAdminDashboardEvents } from './features/admin-dashboard.js';

interface AdminRoute {
  view: string;
  title: string;
  roles: string[];
  init?: () => void | Promise<void>;
}

const ROUTES: Record<string, AdminRoute> = {
  dashboard: {
    view: 'view-dashboard-admin',
    title: 'Dashboard',
    roles: ['super_admin', 'admin'],
    init: () => initAdminWeeklyDashboard(),
  },
  audit: {
    view: 'view-admin-audit',
    title: 'Auditoría',
    roles: ['super_admin', 'admin'],
    init: () => AdminAudit.init(),
  },
  users: {
    view: 'view-admin-users',
    title: 'Usuarios',
    roles: ['super_admin', 'admin'],
    init: () => AdminUsers.init(),
  },
  company: {
    view: 'view-admin-company',
    title: 'Empresas',
    roles: ['super_admin'],
    init: () => AdminCompany.init(),
  },
  invitations: {
    view: 'view-admin-invitations',
    title: 'Invitaciones',
    roles: ['super_admin'],
    init: () => AdminInvitations.init(),
  },
  whitelist: {
    view: 'view-admin-whitelist',
    title: 'Lista Blanca',
    roles: ['super_admin'],
    init: () => AdminWhitelist.init(),
  },
  knowledge: {
    view: 'view-admin-knowledge',
    title: 'Base de Conocimiento',
    roles: ['super_admin', 'admin'],
    init: () => AdminKnowledge.init(),
  },
};

const MOCK_ADMIN_USER = {
  id: 'lab-admin-001',
  email: 'admin@lab.local',
  user_metadata: { email: 'admin@lab.local' },
  aud: 'authenticated',
  role: 'authenticated',
};

const MOCK_ADMIN_PROFILE = {
  id: 'lab-admin-001',
  email: 'admin@lab.local',
  role: 'super_admin',
  company_id: null,
  nickname: 'Admin Lab',
};

function setupSidebar() {
  const sidebarEl = document.querySelector('.sidebar') as HTMLElement | null;
  const sidebarToggleBtn = document.getElementById('sidebar-toggle') as HTMLButtonElement | null;
  const sidebarHeaderBtn = document.getElementById('sidebar-toggle-header') as HTMLButtonElement | null;
  const sidebarCollapsedBtn = document.getElementById('sidebar-toggle-collapsed') as HTMLButtonElement | null;
  const allToggleBtns = [sidebarToggleBtn, sidebarHeaderBtn, sidebarCollapsedBtn].filter(Boolean) as HTMLButtonElement[];
  if (!sidebarEl || !allToggleBtns.length) { return; }

  const savedCollapsed = localStorage.getItem('gravity_sidebar_collapsed') === '1';
  if (savedCollapsed && window.innerWidth > 768) {
    sidebarEl.classList.add('collapsed');
    allToggleBtns.forEach(b => b.classList.add('is-collapsed'));
  }

  const toggleSidebar = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      sidebarEl.classList.toggle('open');
    } else {
      const isCollapsed = sidebarEl.classList.toggle('collapsed');
      allToggleBtns.forEach(b => b.classList.toggle('is-collapsed', isCollapsed));
      localStorage.setItem('gravity_sidebar_collapsed', isCollapsed ? '1' : '0');
      sidebarEl.getBoundingClientRect();
    }
  };
  allToggleBtns.forEach(btn => {
    btn.addEventListener('click', toggleSidebar);
    btn.addEventListener('touchend', toggleSidebar, { passive: false });
  });

  window.addEventListener('resize', () => {
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      sidebarEl.classList.remove('open');
      sidebarEl.classList.remove('collapsed');
      allToggleBtns.forEach(b => b.classList.remove('is-collapsed'));
    } else if (localStorage.getItem('gravity_sidebar_collapsed') === '1') {
      sidebarEl.classList.add('collapsed');
      allToggleBtns.forEach(b => b.classList.add('is-collapsed'));
    }
  });

  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768 && sidebarEl.classList.contains('open')) {
      const target = e.target as HTMLElement;
      const isToggle = allToggleBtns.some(b => b.contains(target));
      if (!sidebarEl.contains(target) && !isToggle) {
        sidebarEl.classList.remove('open');
      }
    }
  });

  document.getElementById('sidebar-close')?.addEventListener('click', () => {
    sidebarEl.classList.remove('open');
  });
}

function parseHashRoute(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return raw.split('?')[0] || 'dashboard';
}

function applyRoleUI(role: string) {
  document.getElementById('superadmin-nav-section')?.classList.toggle('hidden', role !== 'super_admin');
  document.getElementById('admin-nav-section')?.classList.toggle('hidden', role !== 'admin');
}

async function renderRoute(role: string) {
  let key = parseHashRoute();
  if (!ROUTES[key]) { key = 'dashboard'; }
  if (!ROUTES[key].roles.includes(role)) { key = 'dashboard'; }
  if (window.location.hash !== `#/${key}`) {
    window.history.replaceState(null, '', `#/${key}`);
  }

  document.querySelectorAll('.view-section').forEach(section => section.classList.add('hidden'));
  const route = ROUTES[key];
  document.getElementById(route.view)?.classList.remove('hidden');
  document.title = `GRAVITY SYMBIOSIS - Admin · ${route.title}`;

  document.querySelectorAll('.nav-item[data-admin-route]').forEach(item => {
    const el = item as HTMLElement;
    const matchesRoute = el.dataset.adminRoute === key;
    const matchesRole = !el.dataset.adminRole || el.dataset.adminRole === role;
    el.classList.toggle('active', matchesRoute && matchesRole);
  });

  if (window.innerWidth <= 768) {
    document.querySelector('.sidebar')?.classList.remove('open');
  }

  try {
    await route.init?.();
  } catch (err) {
    console.warn('Error inicializando vista admin:', key, err);
  }
}

function bindLogout() {
  const doLogout = async (e?: Event) => {
    if (e) { e.preventDefault(); }
    try {
      await supaClient.signOut();
      localStorage.removeItem('sb-nqaiuixiryqlcszikwgb-auth-token');
    } catch (err) {
      console.error('Error al cerrar sesión', err);
    }
    window.location.replace('/');
  };
  (window as any).doLogout = doLogout;
  document.getElementById('logout-btn')?.addEventListener('click', doLogout);
}

function bindDashboardTheme() {
  const viewDashboardAdmin = document.getElementById('view-dashboard-admin');
  const applyDashTheme = (isLight: boolean) => {
    viewDashboardAdmin?.classList.toggle('light', isLight);
  };
  applyDashTheme(localStorage.getItem('dashboard-theme') !== 'dark');
  window.addEventListener('gravity-theme-change', (e) => {
    applyDashTheme((e as CustomEvent).detail?.on !== false);
  });
}

async function bootstrap() {
  initOpenAITheme();
  document.documentElement.classList.toggle('dark', !document.documentElement.classList.contains('theme-openai'));

  setupSidebar();
  bindLogout();
  bindDashboardTheme();
  bindAdminDashboardEvents();

  const loader = document.getElementById('app-loader');
  const appContainer = document.getElementById('app-container');

  let profile: any = null;
  let user: any = null;
  try {
    const { session } = await supaClient.getCurrentSession();
    if (session?.user) {
      user = session.user;
      const { data } = await supaClient.getProfile(user.id);
      profile = data;
      if (profile && !['admin', 'super_admin'].includes(profile.role)) {
        window.location.replace('/');
        return;
      }
    }
  } catch (err) {
    console.warn('No se pudo resolver la sesión en admin:', err);
  }

  if (!profile) {
    const previewAdmin = new URLSearchParams(window.location.search).get('role') === 'admin';
    user = MOCK_ADMIN_USER;
    profile = { ...MOCK_ADMIN_PROFILE, role: previewAdmin ? 'admin' : 'super_admin' };
  }

  store.currentUser = user;
  store.currentProfile = profile;

  applyRoleUI(profile.role);
  appContainer?.classList.remove('hidden');
  if (loader) { loader.style.display = 'none'; }

  window.addEventListener('hashchange', () => void renderRoute(profile.role));
  await renderRoute(profile.role);
}

document.addEventListener('DOMContentLoaded', () => { void bootstrap(); });
