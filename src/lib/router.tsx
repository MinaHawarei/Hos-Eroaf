import React, { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useLocation } from 'react-router-dom';

export function route(name?: string, params?: any): string {
  if (!name) return '/';
  if (name === 'home' || name === 'dashboard') return '/';
  if (name === 'settings') return '/settings';
  if (name === 'appearance.edit') return '/settings/appearance';
  if (name === 'presentation.liturgy') {
    if (params && typeof params === 'object') {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) sp.append(k, String(v));
      }
      const qs = sp.toString();
      return '/presentation/liturgy' + (qs ? '?' + qs : '');
    }
    return '/presentation/liturgy';
  }
  if (name === 'presentation.lectionary' || name === 'presentation.show') {
    let key = '';
    let qs = '';
    if (typeof params === 'string' || typeof params === 'number') {
      key = String(params);
    } else if (params && typeof params === 'object') {
      key = String(params.dayKey || params.day || '');
      if (params.season) qs = '?season=' + params.season;
    }
    return `/presentation/lectionary/${key}${qs}`;
  }
  if (name === 'presentation.psalmody') {
    if (params && typeof params === 'object') {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) sp.append(k, String(v));
      }
      const qs = sp.toString();
      return '/presentation/psalmody' + (qs ? '?' + qs : '');
    }
    return '/presentation/psalmody';
  }
  if (name === 'presentation.search') return '/presentation/search';
  if (name === 'mirror') return '/presentation/mirror';
  if (name === 'croma') return '/presentation/croma';
  if (name === 'content.index') return '/admin/content';
  if (name === 'content.show') {
    if (params && typeof params === 'object') {
      return `/admin/content/${params.category}/${params.filename}`;
    }
    return '/admin/content';
  }
  if (name === 'content.store') return '/admin/content/store';
  if (name === 'content.update') return '/admin/content/update';
  if (name === 'content.destroy') return '/admin/content/destroy';
  if (name === 'settings.update-church') return '/settings';
  return name.startsWith('/') ? name : `/${name}`;
}

// Make route globally accessible
if (typeof window !== 'undefined') {
  (window as any).route = route;
}

export interface LinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href?: string;
  to?: string;
  className?: string;
  children?: React.ReactNode;
}

export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(({ href, to, children, ...props }, ref) => {
  const destination = to || href || '/';
  return (
    <RouterLink ref={ref} to={destination} {...props}>
      {children}
    </RouterLink>
  );
});
Link.displayName = 'Link';

export function Head({ title }: { title?: string; children?: React.ReactNode }) {
  useEffect(() => {
    if (title) {
      document.title = `${title} - هوس إيروف`;
    }
  }, [title]);
  return null;
}

export interface InertiaLinkProps {
  href: string;
  [key: string]: any;
}

export const router = {
  visit: (url: string, _options?: any) => {
    const clean = url.startsWith('/') ? url : '/' + url;
    window.location.hash = '#' + clean;
  },
  get: (url: string, params?: Record<string, unknown>, _options?: any) => {
    let qs = '';
    if (params) {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) sp.append(k, String(v));
      }
      const s = sp.toString();
      if (s) qs = '?' + s;
    }
    const clean = url.startsWith('/') ? url : '/' + url;
    window.location.hash = '#' + clean + qs;
  },
  reload: () => {
    window.location.reload();
  },
};

export function usePage<T = any>() {
  const location = useLocation();
  return {
    props: {
      auth: {
        user: {
          id: 1,
          name: 'Hos Erof',
          email: 'user@hoserof.local',
        },
      },
      sidebarOpen: false,
    } as T,
    url: location.pathname + location.search,
  };
}

export function useForm<T extends Record<string, any>>(initialValues: T) {
  const [data, setDataState] = useState<T>(initialValues);
  const [processing, setProcessing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [recentlySuccessful, setRecentlySuccessful] = useState(false);

  const setData = (keyOrFn: any, value?: any) => {
    if (typeof keyOrFn === 'function') {
      setDataState(keyOrFn);
    } else if (typeof keyOrFn === 'string') {
      setDataState((prev) => ({ ...prev, [keyOrFn]: value }));
    } else {
      setDataState(keyOrFn);
    }
  };

  return {
    data,
    setData,
    processing,
    setProcessing,
    errors,
    setErrors,
    recentlySuccessful,
    setRecentlySuccessful,
    post: async (_url: string, _opts?: any) => {},
    put: async (_url: string, _opts?: any) => {},
    patch: async (_url: string, _opts?: any) => {},
    delete: async (_url: string, _opts?: any) => {},
    reset: () => setDataState(initialValues),
  };
}
