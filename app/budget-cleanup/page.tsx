'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BudgetSearchTab } from './components/BudgetSearchTab';
import { DeletionLogTab } from './components/DeletionLogTab';

export default function BudgetCleanupPage() {
  const [tab, setTab] = useState<'search' | 'logs'>('search');

  const tabClass = (active: boolean) =>
    `px-4 py-2 -mb-px border-b-2 font-medium transition-colors ${
      active
        ? 'border-green-main text-green-main'
        : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-white'
    }`;

  return (
    <div className="max-w-7xl mx-auto">
      <Link href="/home" className="text-sm text-gray-500 hover:text-green-main">
        ← Voltar
      </Link>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mt-2 mb-1">Limpeza de Orçamentos Antigos</h1>
      <p className="text-gray-600 dark:text-gray-300 mb-6">
        Busque e exclua orçamentos antigos do Master Data. Orçamentos com menos de 6 meses (desde a criação) não podem
        ser excluídos. Todas as exclusões ficam registradas no histórico.
      </p>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 mb-6">
        <button className={tabClass(tab === 'search')} onClick={() => setTab('search')}>
          Buscar e excluir
        </button>
        <button className={tabClass(tab === 'logs')} onClick={() => setTab('logs')}>
          Histórico de exclusões
        </button>
      </div>

      {tab === 'search' ? <BudgetSearchTab /> : <DeletionLogTab />}
    </div>
  );
}
