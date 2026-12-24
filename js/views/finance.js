/* ==========================================================================
   Dedicated Finance & Pet Insurance Ledger View
   - Year filter pills above (Current YYYY, prior years, All Years)
   - Horizontal SVG Bar Chart summarizing category spend for active filter
   - Unified expandable Category Containers with category-wise subtotals
   - Monthly Insurance Auto-Increment prompt ("Has insurance been paid?")
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  getPendingInsurancePrompt,
  todayISO,
} from '../utils.js';

const BAR_PALETTE = [
  '#1B324B',
  '#B48A3E',
  '#3E6254',
  '#96362A',
  '#2E5A88',
  '#6E5773',
  '#4E7A66',
  '#8C6239',
];

function renderCategoryBarChartSVG(categoryTotals, totalSpent, currency) {
  if (!categoryTotals.length || totalSpent <= 0) {
    return `<p class="muted" style="padding:10px 0;">No expenses logged for this period.</p>`;
  }

  const maxVal = Math.max(...categoryTotals.map((c) => c.sum), 1);

  return `
    <div class="finance-bar-list" role="img" aria-label="Horizontal bar chart of expenses by category">
      ${categoryTotals
        .map(({ cat, sum, count }, idx) => {
          const pctWidth = Math.max(2, Math.round((sum / maxVal) * 100));
          const pctShare = ((sum / totalSpent) * 100).toFixed(1);
          const color = BAR_PALETTE[idx % BAR_PALETTE.length];
          return `
            <button
              type="button"
              class="finance-bar-row"
              data-action="finance-toggle-cat"
              data-category="${escapeHtml(cat)}"
              title="Click to open ${escapeHtml(cat)} ledger"
            >
              <div class="finance-bar-label">
                <span>${escapeHtml(cat)}</span>
                <span class="field-hint">${count} item${count === 1 ? '' : 's'} · ${pctShare}%</span>
              </div>
              <div class="finance-bar-track">
                <div class="finance-bar-fill" style="width:${pctWidth}%; background:${color};"></div>
              </div>
              <div class="finance-bar-amount tabular">${escapeHtml(formatCurrency(sum, currency))}</div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;
}

export function renderFinanceView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to view their Finance &amp; Insurance ledger.</p></div>`;
  }

  const editable = canEditPet(pet);
  const settings = store.settings;
  const currentYear = todayISO().slice(0, 4);
  const allExpenses = [...(pet.expenses || [])].sort((a, b) =>
    (b.date || '').localeCompare(a.date || '')
  );

  // Derive available years dynamically (always include Current year)
  const yearsSet = new Set(
    allExpenses
      .map((e) => String(e.date || '').slice(0, 4))
      .filter((y) => /^\d{4}$/.test(y))
  );
  yearsSet.add(currentYear);
  const years = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));

  const activeYear =
    store.financeYearFilter === 'all'
      ? 'all'
      : years.includes(store.financeYearFilter)
        ? store.financeYearFilter
        : currentYear;

  const yearScoped =
    activeYear === 'all'
      ? allExpenses
      : allExpenses.filter((e) => String(e.date || '').startsWith(activeYear));

  // Group into Category Containers
  const byCategory = new Map();
  for (const e of yearScoped) {
    const cat = String(e.category || 'Other').trim() || 'Other';
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat).push(e);
  }

  const categoryGroups = Array.from(byCategory.entries())
    .map(([cat, items]) => {
      const sum = items.reduce((acc, e) => acc + Number(e.amount || 0), 0);
      const reimbursed = items.reduce((acc, e) => acc + Number(e.reimbursedAmount || 0), 0);
      return { cat, items, sum, reimbursed, count: items.length };
    })
    .sort((a, b) => b.sum - a.sum);

  const totalSpent = yearScoped.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalReimbursed = yearScoped.reduce((sum, e) => sum + Number(e.reimbursedAmount || 0), 0);
  const pendingCount = yearScoped.filter(
    (e) => e.claimStatus === 'Pending' || e.claimStatus === 'Submitted'
  ).length;
  const netCost = Math.max(0, totalSpent - totalReimbursed);

  const expandedCat =
    store.financeExpandedCategory && byCategory.has(store.financeExpandedCategory)
      ? store.financeExpandedCategory
      : null;

  const insPrompt = editable ? getPendingInsurancePrompt(pet) : null;
  const ownersText = (pet.owners || []).length ? `Owners: ${pet.owners.join(', ')}` : 'Family Pet';

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">${escapeHtml(ownersText)} · ${editable ? 'Editor' : 'View-Only'}</div>
        <h1>${escapeHtml(pet.name)}’s Finance &amp; Insurance</h1>
      </div>
      <div class="page-header-actions" style="display:flex; gap:8px; flex-wrap:wrap;">
        ${
          store.mode === 'drive'
            ? `<button type="button" class="btn" data-action="sync-drive" ${store.syncing ? 'disabled' : ''}>
                 ${icon('refresh')} ${store.syncing ? 'Syncing…' : 'Sync Drive'}
               </button>`
            : ''
        }
        ${
          editable
            ? `<button type="button" class="btn" data-action="open-modal" data-modal="insurance-plan-form">
                 ${icon('shield')} Insurance Auto-Pay
               </button>
               <button type="button" class="btn btn-primary" data-action="open-modal" data-modal="expense-form">
                 ${icon('dollar')} Log Expense / Claim
               </button>`
            : ''
        }
      </div>
    </header>

    ${
      insPrompt
        ? `<section class="card insurance-prompt-card" aria-label="Monthly Insurance Confirmation">
             <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
               <div>
                 <span class="badge badge-gold">Monthly Insurance Check</span>
                 <h2 style="margin-top:6px;">Has ${escapeHtml(insPrompt.provider)} (${escapeHtml(formatCurrency(insPrompt.monthlyAmount, settings.currency))}) been paid for ${escapeHtml(insPrompt.monthLabel)}?</h2>
                 <p class="card-subtitle">Confirming automatically adds ${escapeHtml(insPrompt.monthLabel)} and updates your Pet Insurance subtotal.</p>
               </div>
               <div style="display:flex; gap:8px; flex-wrap:wrap;">
                 <button type="button" class="btn btn-primary btn-sm" data-action="insurance-confirm-month">
                   ${icon('check')} Yes, Record ${escapeHtml(formatCurrency(insPrompt.monthlyAmount, settings.currency))}
                 </button>
                 <button type="button" class="btn btn-sm" data-action="insurance-skip-month">
                   Not Yet / Skip
                 </button>
               </div>
             </div>
           </section>`
        : ''
    }

    <div class="records-filter-strip" role="group" aria-label="Filter finance by year" style="margin-bottom:14px;">
      ${years
        .map((y) => {
          const cnt = allExpenses.filter((e) => String(e.date || '').startsWith(y)).length;
          const label = y === currentYear ? `Current (${y})` : y;
          return `<button type="button" class="chip-btn ${activeYear === y ? 'active' : ''}" data-action="finance-year" data-year="${escapeHtml(y)}">${escapeHtml(label)} (${cnt})</button>`;
        })
        .join('')}
      <button type="button" class="chip-btn ${activeYear === 'all' ? 'active' : ''}" data-action="finance-year" data-year="all">
        All Years (${allExpenses.length})
      </button>
    </div>

    <section class="grid-metrics">
      <div class="metric-card">
        <span class="metric-label">${activeYear === 'all' ? 'Total Logged Spend' : `${activeYear === currentYear ? 'Current Year' : escapeHtml(activeYear)} Spend`}</span>
        <span class="metric-value">${escapeHtml(formatCurrency(totalSpent, settings.currency))}</span>
        <span class="metric-note">${yearScoped.length} recorded bill${yearScoped.length === 1 ? '' : 's'}</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Insurance Reimbursed</span>
        <span class="metric-value">${escapeHtml(formatCurrency(totalReimbursed, settings.currency))}</span>
        <span class="metric-note">${escapeHtml(pet.passport?.insuranceProvider || 'Spot Pet Insurance')}</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Net Out-of-Pocket</span>
        <span class="metric-value">${escapeHtml(formatCurrency(netCost, settings.currency))}</span>
        <span class="metric-note">After reimbursements</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Open Claims</span>
        <span class="metric-value">${pendingCount}</span>
        <span class="metric-note">Pending insurer decision</span>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Expense Breakdown Chart (${activeYear === 'all' ? 'All Years' : activeYear === currentYear ? `Current · ${escapeHtml(activeYear)}` : escapeHtml(activeYear)})</h2>
          <p class="card-subtitle">Tap any bar below to expand that category’s detailed ledger.</p>
        </div>
      </div>
      ${renderCategoryBarChartSVG(categoryGroups, totalSpent, settings.currency)}
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Categories &amp; Itemized Ledgers (${categoryGroups.length})</h2>
          <p class="card-subtitle">Tap any category container below to open or close its detailed ledger.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="expense-form">
                 ${icon('plus')} Add Entry
               </button>`
            : ''
        }
      </div>

      ${
        categoryGroups.length
          ? `<div class="finance-accordion-list">
               ${categoryGroups
                 .map(({ cat, items, sum, reimbursed, count }) => {
                   const isOpen = expandedCat === cat;
                   const isDaycareCat = cat.toLowerCase().includes('daycare');
                   return `
                     <div class="finance-cat-block ${isOpen ? 'is-open' : ''}">
                       <button
                         type="button"
                         class="finance-cat-pill"
                         data-action="finance-toggle-cat"
                         data-category="${escapeHtml(cat)}"
                         aria-expanded="${isOpen}"
                       >
                         <div class="finance-cat-left">
                           <span class="badge ${isDaycareCat ? 'badge-gold' : 'badge-neutral'}">${escapeHtml(cat)}</span>
                           <span class="field-hint">${count} entr${count === 1 ? 'y' : 'ies'}${reimbursed > 0 ? ` · ${escapeHtml(formatCurrency(reimbursed, settings.currency))} reimbursed` : ''}</span>
                         </div>
                         <div class="finance-cat-right">
                           <strong class="tabular">${escapeHtml(formatCurrency(sum, settings.currency))}</strong>
                           <span class="finance-cat-caret" aria-hidden="true">${isOpen ? '▴' : '▾'}</span>
                         </div>
                       </button>

                       ${
                         isOpen
                           ? `<div class="finance-cat-drawer">
                                <div class="table-wrap">
                                  <table class="data-table">
                                    <thead>
                                      <tr>
                                        <th>Date</th>
                                        <th>Vendor &amp; Description</th>
                                        <th>Amount</th>
                                        <th>Claim Status</th>
                                        <th>Reimbursed</th>
                                        ${editable ? '<th style="text-align:right;">Actions</th>' : ''}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      ${items
                                        .map((e) => {
                                          const claimBadge =
                                            e.claimStatus === 'Reimbursed' || e.claimStatus === 'Approved'
                                              ? 'badge-ok'
                                              : e.claimStatus === 'Pending' || e.claimStatus === 'Submitted'
                                                ? 'badge-warn'
                                                : e.claimStatus === 'Denied'
                                                  ? 'badge-danger'
                                                  : 'badge-neutral';
                                          return `
                                            <tr>
                                              <td class="tabular">${escapeHtml(formatDate(e.date, settings.dateFormat))}</td>
                                              <td>
                                                <strong>${escapeHtml(e.vendor)}</strong>
                                                <div class="field-hint">${escapeHtml(e.description)}</div>
                                              </td>
                                              <td class="tabular"><strong>${escapeHtml(formatCurrency(e.amount, settings.currency))}</strong></td>
                                              <td><span class="badge ${claimBadge}">${escapeHtml(e.claimStatus || 'Not Claimed')}</span></td>
                                              <td class="tabular">${escapeHtml(formatCurrency(e.reimbursedAmount || 0, settings.currency))}</td>
                                              ${
                                                editable
                                                  ? `<td>
                                                       <div style="display:flex;gap:0.25rem;justify-content:flex-end;align-items:center;white-space:nowrap;">
                                                         <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="expense-form" data-id="${escapeHtml(e.id)}" aria-label="Edit expense" title="Edit">
                                                           ${icon('edit')} Edit
                                                         </button>
                                                         <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="expense-repeat-form" data-id="${escapeHtml(e.id)}" title="Repeat Monthly">
                                                           ${icon('calendar')} Repeat
                                                         </button>
                                                         <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="expenses" data-item-id="${escapeHtml(e.id)}" aria-label="Delete expense">
                                                           ${icon('trash')}
                                                         </button>
                                                       </div>
                                                     </td>`
                                                  : ''
                                              }
                                            </tr>
                                          `;
                                        })
                                        .join('')}
                                    </tbody>
                                  </table>
                                </div>
                              </div>`
                           : ''
                       }
                     </div>
                   `;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No expenses or insurance claims logged for this period.</p></div>`
      }
    </section>
  `;
}
