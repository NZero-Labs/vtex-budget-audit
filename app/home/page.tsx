'use client';

/**
 * Página Home - Seleção de tipo de comparação
 * Design System Amara NZero
 */

import Link from 'next/link';

/**
 * Card de seleção para tipo de comparação
 */
interface SelectionCardProps {
  title: string;
  description: string;
  href: string;
  icon: React.ReactNode;
  accentColor: 'green' | 'cyan' | 'purple';
}

function SelectionCard({ title, description, href, icon, accentColor }: SelectionCardProps) {
  const accentStyles = {
    green: {
      border: 'hover:border-green-main',
      iconBg: 'bg-green-main/10',
      iconColor: 'text-green-main',
      button: 'bg-green-main hover:bg-green-light',
    },
    cyan: {
      border: 'hover:border-brand-cyan',
      iconBg: 'bg-brand-cyan/10',
      iconColor: 'text-brand-cyan',
      button: 'bg-brand-cyan hover:bg-brand-cyan/80',
    },
    purple: {
      border: 'hover:border-purple-500',
      iconBg: 'bg-purple-500/10',
      iconColor: 'text-purple-500',
      button: 'bg-purple-500 hover:bg-purple-600',
    },
  };

  const styles = accentStyles[accentColor];

  return (
    <Link href={href} className="block group">
      <div className={`
        bg-white dark:bg-gray-800 rounded-xl shadow-card 
        border-2 border-gray-200 dark:border-gray-700 
        transition-all duration-300 
        ${styles.border}
        hover:shadow-lg hover:-translate-y-1
        p-8
      `}>
        {/* Ícone */}
        <div className={`
          w-16 h-16 rounded-xl ${styles.iconBg} 
          flex items-center justify-center mb-6
        `}>
          <div className={styles.iconColor}>
            {icon}
          </div>
        </div>

        {/* Título */}
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
          {title}
        </h2>

        {/* Descrição */}
        <p className="text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
          {description}
        </p>

        {/* Botão */}
        <div className={`
          inline-flex items-center px-4 py-2 rounded-lg
          ${styles.button} text-white font-medium
          transition-colors duration-200
          group-hover:gap-3
        `}>
          <span>Acessar</span>
          <svg 
            className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </Link>
  );
}

/**
 * Ícone de carrinho de compras
 */
function CartIcon() {
  return (
    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
    </svg>
  );
}

/**
 * Ícone de balança/comparação
 */
function ScaleIcon() {
  return (
    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v17.25m0 0c-1.472 0-2.882.265-4.185.75M12 20.25c1.472 0 2.882.265 4.185.75M18.75 4.97A48.416 48.416 0 0012 4.5c-2.291 0-4.545.16-6.75.47m13.5 0c1.01.143 2.01.317 3 .52m-3-.52l2.62 10.726c.122.499-.106 1.028-.589 1.202a5.988 5.988 0 01-2.031.352 5.988 5.988 0 01-2.031-.352c-.483-.174-.711-.703-.59-1.202L18.75 4.971zm-16.5.52c.99-.203 1.99-.377 3-.52m0 0l2.62 10.726c.122.499-.106 1.028-.589 1.202a5.989 5.989 0 01-2.031.352 5.989 5.989 0 01-2.031-.352c-.483-.174-.711-.703-.59-1.202L5.25 4.971z" />
    </svg>
  );
}

/**
 * Ícone de histórico/versões
 */
function HistoryIcon() {
  return (
    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

/**
 * Ícone de upload de planilha
 */
function UploadIcon() {
  return (
    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
    </svg>
  );
}

/**
 * Ícone de lixeira
 */
function TrashIcon() {
  return (
    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Auditoria de Orçamentos
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
          Selecione o tipo de comparação que deseja realizar para identificar divergências 
          e garantir a consistência dos valores.
        </p>
      </div>

      {/* Cards de seleção */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Orçamento vs Carrinho */}
        <SelectionCard
          title="Orçamento vs Carrinho"
          description="Compare um orçamento do Master Data com um carrinho ativo (OrderForm) da VTEX para verificar se os valores estão alinhados."
          href="/compare"
          icon={<CartIcon />}
          accentColor="green"
        />

        {/* Orçamento vs Orçamento */}
        <SelectionCard
          title="Orçamento vs Orçamento"
          description="Compare dois orçamentos para identificar diferenças de preços, quantidades e peso. Entenda qual é mais caro e por quê."
          href="/compare-budgets"
          icon={<ScaleIcon />}
          accentColor="cyan"
        />

        {/* Orçamento vs Versões */}
        <SelectionCard
          title="Orçamento vs Versões"
          description="Compare a versão atual de um orçamento com versões anteriores para identificar alterações ao longo do tempo."
          href="/compare-versions"
          icon={<HistoryIcon />}
          accentColor="purple"
        />

        {/* Atualização de integradores via planilha */}
        <SelectionCard
          title="Atualizar Integradores"
          description="Envie uma planilha (xlsx/csv) de CNPJs para atualizar a base do cupom ativa (has_used_coupon) ou de segunda compra (repurchase)."
          href="/update-integrators"
          icon={<UploadIcon />}
          accentColor="green"
        />

        {/* Limpeza de orçamentos antigos */}
        <SelectionCard
          title="Limpar Orçamentos Antigos"
          description="Busque orçamentos criados há mais de 6 meses e exclua-os individualmente ou em massa, com histórico e relatório das exclusões."
          href="/budget-cleanup"
          icon={<TrashIcon />}
          accentColor="purple"
        />
      </div>

      {/* Info adicional */}
      <div className="mt-12 p-6 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700">
        <div className="flex items-start gap-4">
          <div className="p-2 bg-status-info/10 rounded-lg">
            <svg className="w-6 h-6 text-status-info" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
              Dica
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              A comparação Orçamento vs Orçamento agora inclui informações de peso dos itens, 
              permitindo análises mais completas para cálculos de frete e logística.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
