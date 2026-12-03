import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { PuestosEditor } from '@/components/admin/PuestosEditor';
import type { PuestoForm } from '@/types/feria';

/**
 * **El editor de puestos de una feria** — B-2230. Lo que importa de la pantalla:
 * cada fila nace con su id `pst_` (trampa 2), duplicar da uno nuevo, sacar una
 * fila no renumera las otras, y el WhatsApp nace **sin** la casilla de publicar.
 */
afterEach(cleanup);

let ultimo: PuestoForm[] = [];

function Arnes() {
  const [puestos, setPuestos] = useState<PuestoForm[]>([]);
  ultimo = puestos;
  return (
    <PuestosEditor
      puestos={puestos}
      onChange={(p) => {
        ultimo = p;
        setPuestos(p);
      }}
      fichas={[{ directorio: 'librerias', slug: 'casa-brandon', nombre: 'Casa Brandon' }]}
      errorDe={() => undefined}
    />
  );
}

describe('PuestosEditor — B-2230', () => {
  it('agrega puestos con id `pst_` y el WhatsApp sin publicar', () => {
    render(<Arnes />);
    fireEvent.click(screen.getByRole('button', { name: '+ Agregar puesto' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Agregar puesto' }));
    expect(ultimo).toHaveLength(2);
    for (const p of ultimo) {
      expect(p.id).toMatch(/^pst_/);
      expect(p.whatsappPublico).toBe(false);
    }
    expect(new Set(ultimo.map((p) => p.id)).size).toBe(2);
    const casillas = screen.getAllByLabelText('Es del puesto y se puede publicar') as HTMLInputElement[];
    expect(casillas.every((c) => !c.checked)).toBe(true);
  });

  it('sacar el primero deja el id del segundo como estaba', () => {
    render(<Arnes />);
    fireEvent.click(screen.getByRole('button', { name: '+ Agregar puesto' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Agregar puesto' }));
    const segundo = ultimo[1]!.id;
    fireEvent.click(screen.getAllByRole('button', { name: /^Sacar el puesto/ })[0]!);
    expect(ultimo.map((p) => p.id)).toEqual([segundo]);
  });

  it('ofrece las fichas publicadas para enlazar el puesto', () => {
    render(<Arnes />);
    fireEvent.click(screen.getByRole('button', { name: '+ Agregar puesto' }));
    expect(screen.getByRole('option', { name: 'Casa Brandon (Librería)' })).toBeTruthy();
  });
});
