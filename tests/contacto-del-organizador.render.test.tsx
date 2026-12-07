import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Roadmap 2.6 y B-2258 — al elegir un organizador que ya existe, su Instagram y
 * su web de las otras actividades **se completan solos** en los campos vacíos.
 * Con el organizador con el que se abrió la actividad, en cambio, se **ofrecen**
 * con «Completar»: abrir no ensucia el formulario.
 */
vi.mock('@/lib/analytics', () => ({
  medir: vi.fn(),
  medirFuncion: vi.fn(),
  medirSeccion: vi.fn(),
  medirPanelAbierto: vi.fn(),
  registrarVersion: vi.fn(),
  analiticaHabilitada: () => false,
}));
vi.mock('@/components/admin/useOpciones', () => ({
  useOpciones: () => {
    const valores = [{ slug: 'casa-brandon', label: 'Casa Brandon', orden: 99, fijo: false, usos: 3 }];
    return { valores, elegibles: valores, cargando: false };
  },
  useLabelsTaxonomia: () => ({}),
}));
vi.mock('@/components/admin/useContactoDeOrganizador', () => ({
  useContactoDeOrganizador: (slug: string | null) =>
    slug === 'casa-brandon'
      ? {
          instagram: { texto: '@casabrandon', href: 'https://instagram.com/casabrandon' },
          web: { texto: 'https://casabrandon.com.ar', href: 'https://casabrandon.com.ar/' },
        }
      : null,
}));

import { SeccionQuien } from '@/components/admin/formulario/SeccionQuien';
import { formVacio } from '@/lib/formulario/estadoInicial';
import type { ActividadForm } from '@/types/actividad';

afterEach(cleanup);

function Arnes({ inicial = '' }: { inicial?: string }) {
  const [form, setForm] = useState<ActividadForm>(() => ({
    ...formVacio(),
    organizador: { nombre: inicial, instagram: '', web: '' },
  }));
  return (
    <SeccionQuien
      form={form}
      set={(k, v) => setForm((f) => ({ ...f, [k]: v }))}
      errorDe={() => undefined}
      uid="uid_test"
      rol="admin"
      esTaller={false}
      esCharla={false}
      nombrePersona="Tallerista"
    />
  );
}

const nombre = () => document.getElementById('org-nombre') as HTMLInputElement;
const instagram = () => screen.getByLabelText(/^instagram del organizador/i) as HTMLInputElement;
const web = () => screen.getByLabelText(/^web del organizador/i) as HTMLInputElement;

describe('el contacto del organizador, completado al elegirlo', () => {
  it('elegir un organizador que ya existe completa su Instagram y su web, y lo dice', () => {
    render(<Arnes />);
    fireEvent.change(nombre(), { target: { value: 'Casa Brandon' } });
    expect(instagram().value).toBe('@casabrandon');
    expect(web().value).toBe('https://casabrandon.com.ar');
    expect(screen.getByText(/Completamos su contacto/)).toBeTruthy();
  });

  it('si el nombre sigue cambiando, lo completado se va', () => {
    render(<Arnes />);
    fireEvent.change(nombre(), { target: { value: 'Casa Brandon' } });
    fireEvent.change(nombre(), { target: { value: 'Casa Brandon Sur' } });
    expect(instagram().value).toBe('');
    expect(web().value).toBe('');
    expect(screen.queryByText(/Completamos su contacto/)).toBeNull();
  });

  it('no pisa lo que ya estaba escrito, ni lo que se corrigió después', () => {
    render(<Arnes />);
    fireEvent.change(web(), { target: { value: 'https://otra.com' } });
    fireEvent.change(nombre(), { target: { value: 'Casa Brandon' } });
    expect(instagram().value).toBe('@casabrandon');
    expect(web().value).toBe('https://otra.com');
    fireEvent.change(instagram(), { target: { value: '' } });
    expect(instagram().value).toBe('');
  });
});

describe('el contacto del organizador, ofrecido al abrir', () => {
  it('volver a escribir el mismo organizador con el que se abrió no completa nada', () => {
    render(<Arnes inicial="Casa Brandon" />);
    fireEvent.change(nombre(), { target: { value: 'casa brandon' } });
    expect(instagram().value).toBe('');
    expect(screen.getByRole('button', { name: 'Completar' })).toBeTruthy();
  });

  it('con un organizador que ya existe, ofrece su Instagram y su web, y «Completar» los pone', () => {
    render(<Arnes inicial="casa brandon" />);
    expect(screen.getByText(/Sus otras actividades dicen @casabrandon · https:\/\/casabrandon.com.ar/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Completar' }));
    expect((screen.getByLabelText(/^instagram del organizador/i) as HTMLInputElement).value).toBe('@casabrandon');
    expect((screen.getByLabelText(/^web del organizador/i) as HTMLInputElement).value).toBe(
      'https://casabrandon.com.ar',
    );
    // Ya no falta nada: la oferta se va.
    expect(screen.queryByRole('button', { name: 'Completar' })).toBeNull();
  });

  it('con un organizador nuevo no ofrece nada', () => {
    render(<Arnes inicial="Una casa nueva" />);
    expect(screen.queryByText(/Sus otras actividades dicen/)).toBeNull();
  });
});
