/* ==========================================================================
   Dedicated Finance & Pet Insurance Ledger View
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import { escapeHtml, formatCurrency, formatDate } from '../utils.js';

export function renderFinanceView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to view their Finance &amp; Insurance ledger.</p></div>`;
  }

  const editable = canEditPet(pet);
  const settings = store.settings;
  const allExpenses = [...(pet.expenses || [])].sort((a, b) =>
    (b.date || '').localeCompare(a.date || '')
  );

  // Derive available years & categories dynamically
  const years = Array.from(
    new Set(
      allExpenses
        .map((e) => String(e.date || '').slice(0, 4))
        .filter((y) => /^\d{4}$/.test(y))
    )
  ).sort((a, b) => b.localeCompare(a));

  const activeYear =
    store.financeYearFilter && years.includes(store.financeYearFilter)
      ? store.financeYearFilter
      : 'all';

  const yearScoped =
    activeYear === 'all'
      ? allExpenses
      : allExpenses.filter((e) => String(e.date || '').startsWith(activeYear));

  const categories = Array.from(
    new Set(yearScoped.map((e) => String(e.category || 'Other').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const activeCat =
    store.financeCategoryFilter && categories.includes(store.financeCategoryFilter)
      ? store.financeCategoryFilter
      : 'all';

  const filtered =
    activeCat === 'all'
      ? yearScoped
      : yearScoped.filter((e) => String(e.category || 'Other').trim() === activeCat);

  const totalSpent = filtered.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalReimbursed = filtered.reduce((sum, e) => sum + Number(e.reimbursedAmount || 0), 0);
  const pendingCount = filtered.filter(
    (e) => e.claimStatus === 'Pending' || e.claimStatus === 'Submitted'
  ).length;
  const netCost = Math.max(0, totalSpent - totalReimbursed);

  // Category breakdown for the active year
  const categoryTotals = categories
    .map((cat) => {
      const sum = yearScoped
        .filter((e) => String(e.category || 'Other').trim() === cat)
        .reduce((acc, e) => acc + Number(e.amount || 0), 0);
      return { cat, sum };
    })
    .sort((a, b) => b.sum - a.sum);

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
            ? `<button type="button" class="btn btn-primary" data-action="open-modal" data-modal="expense-form">
                 ${icon('dollar')} Log Expense / Claim
               </button>`
            : ''
        }
      </div>
    </header>

    <section class="grid-metrics">
      <div class="metric-card">
        <span class="metric-label">${activeYear === 'all' ? 'Total Logged Spend' : `${escapeHtml(activeYear)} Spend`}</span>
        <span class="metric-value">${escapeHtml(formatCurrency(totalSpent, settings.currency))}</span>
        <span class="metric-note">${filtered.length} recorded bill${filtered.length === 1 ? '' : 's'}</span>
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
          <h2>Filter by Year &amp; Category</h2>
          <p class="card-subtitle">
            Vet visits, daycare packs, pharmacy, Chewy supplies, Uber Pet rides, licenses, and Spot insurance.
          </p>
        </div>
      </div>

      <div class="records-filter-strip" role="group" aria-label="Filter expenses by year" style="margin-bottom:10px;">
        <button type="button" class="chip-btn ${activeYear === 'all' ? 'active' : ''}" data-action="finance-year" data-year="all">
          All Years (${allExpenses.length})
        </button>
        ${years
          .map((y) => {
            const cnt = allExpenses.filter((e) => String(e.date || '').startsWith(y)).length;
            return `<button type="button" class="chip-btn ${activeYear === y ? 'active' : ''}" data-action="finance-year" data-year="${escapeHtml(y)}">${escapeHtml(y)} (${cnt})</button>`;
          })
          .join('')}
      </div>

      ${
        categories.length
          ? `<div class="records-filter-strip" role="group" aria-label="Filter expenses by category">
               <button type="button" class="chip-btn ${activeCat === 'all' ? 'active' : ''}" data-action="finance-category" data-category="all">
                 All Categories
               </button>
               ${categoryTotals
                 .map(
                   ({ cat, sum }) => `
                   <button type="button" class="chip-btn ${activeCat === cat ? 'active' : ''}" data-action="finance-category" data-category="${escapeHtml(cat)}">
                     ${escapeHtml(cat)} · ${escapeHtml(formatCurrency(sum, settings.currency))}
                   </button>`
                 )
                 .join('')}
             </div>`
          : ''
      }
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Itemized Finance Ledger (${filtered.length})</h2>
          <p class="card-subtitle">
            ${activeYear === 'all' ? 'All recorded years' : `Year ${escapeHtml(activeYear)}`}
            ${activeCat === 'all' ? '' : ` · ${escapeHtml(activeCat)}`}
            — synced automatically with Daycare packs &amp; Spot reimbursements.
          </p>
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
        filtered.length
          ? `<div class="table-wrap">
               <table class="data-table">
                 <thead>
                   <tr>
                     <th>Date</th>
                     <th>Category</th>
                     <th>Vendor &amp; Description</th>
                     <th>Amount</th>
                     <th>Claim Status</th>
                     <th>Reimbursed</th>
                     ${editable ? '<th style="text-align:right;">Actions</th>' : ''}
                   </tr>
                 </thead>
                 <tbody>
                   ${filtered
                     .map((e) => {
                       const claimBadge =
                         e.claimStatus === 'Reimbursed' || e.claimStatus === 'Approved'
                           ? 'badge-ok'
                           : e.claimStatus === 'Pending' || e.claimStatus === 'Submitted'
                             ? 'badge-warn'
                             : e.claimStatus === 'Denied'
                               ? 'badge-danger'
                               : 'badge-neutral';
                       const isDaycare =
                         e.sourceType === 'daycarePack' ||
                         String(e.category || '').toLowerCase().includes('daycare');
                       return `
                         <tr>
                           <td class="tabular">${escapeHtml(formatDate(e.date, settings.dateFormat))}</td>
                           <td><span class="badge ${isDaycare ? 'badge-gold' : 'badge-neutral'}">${escapeHtml(e.category)}</span></td>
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
             </div>`
          : `<div class="empty-state"><p>No expenses or insurance claims match this filter.</p></div>`
      }
    </section>
  `;
}
