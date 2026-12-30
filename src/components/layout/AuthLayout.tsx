import React from 'react';
import { Link } from 'react-router-dom';
import { Brand } from './Sidebar';
import { LanguagePicker, LookButton } from './TopBar';
import { BASE } from '@/lib/api';

/** Signing in, joining and resetting a password share this frame: the inyambo on one side, the form on the other. */
const AuthLayout: React.FC<{ title: string; text?: React.ReactNode; children: React.ReactNode; foot?: React.ReactNode }> = ({ title, text, children, foot }) => (
  <div className="flex min-h-dvh">
    <div className="relative hidden flex-1 overflow-hidden lg:block"><img src={`${BASE}img/inyambo.webp`} alt="Inyambo, the long-horned royal cattle of Rwanda" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/25" /><div className="absolute inset-x-12 bottom-14 max-w-lg text-white"><div className="divider-imigongo mb-6 w-40" /><p className="font-cinzel text-4xl font-bold leading-tight">Our heritage, in our own voices</p><p className="mt-4 text-base text-white/80">Stories, songs, places and crafts from across Rwanda, shared by the people who live them.</p></div></div>
    <div className="flex w-full flex-col px-5 py-5 sm:px-10 lg:w-[520px] lg:flex-shrink-0 lg:border-l lg:border-umurage-border lg:bg-umurage-surface">
      <div className="flex items-center justify-between"><Link to="/login" aria-label="Umurage Hub"><Brand /></Link><div className="flex items-center"><LanguagePicker /><LookButton /></div></div>
      <div className="mx-auto my-auto w-full max-w-md py-10"><h1 className="text-3xl font-bold tracking-tight">{title}</h1>{text && <p className="mt-2 text-sm text-umurage-muted">{text}</p>}<div className="mt-7">{children}</div>{foot && <p className="mt-7 text-center text-sm text-umurage-muted">{foot}</p>}</div>
    </div>
  </div>
);
export default AuthLayout;
