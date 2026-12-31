/* ==========================================================================
   Ask the Vet — Pre-Visit Questions & Vet Advice Log
   - Automatically records dateAsked when a question is added
   - Automatically records dateAnswered when marked answered or response saved
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import { escapeHtml, formatDate } from '../utils.js';

const QUESTION_CATEGORIES = [
  'General',
  'Vaccines',
  'Medications',
  'Diet & Weight',
  'Symptoms',
  'Behavior',
];

export function renderAskVetView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to manage their Ask the Vet questions.</p></div>`;
  }

  const editable = canEditPet(pet);
  const df = store.settings.dateFormat;
  const primaryVet =
    (pet.vets || []).find((v) => (v.role || '').toLowerCase().includes('primary')) ||
    (pet.vets || [])[0] ||
    null;

  const questions = [...(pet.vetQuestions || [])];
  const openQuestions = questions
    .filter((q) => !q.answered)
    .sort((a, b) => (b.dateAsked || '').localeCompare(a.dateAsked || ''));
  const answeredQuestions = questions
    .filter((q) => q.answered)
    .sort((a, b) => (b.dateAnswered || b.dateAsked || '').localeCompare(a.dateAnswered || a.dateAsked || ''));

  const ownersText = (pet.owners || []).length ? `Owners: ${pet.owners.join(', ')}` : 'Family Pet';

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">${escapeHtml(ownersText)} · ${editable ? 'Editor' : 'View-Only'}</div>
        <h1>Ask the Vet — ${escapeHtml(pet.name)}</h1>
        <p class="secondary" style="margin-top:4px;">
          Jot down questions before your next appointment${primaryVet ? ` at <strong>${escapeHtml(primaryVet.clinic)}</strong>` : ''}. Dates asked and vet responses are recorded automatically.
        </p>
      </div>
      <div class="page-header-actions" style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn" data-action="nav" data-view="overview">
          ${icon('arrowLeft')} Family Hub
        </button>
        <button type="button" class="btn" data-action="nav" data-view="health">
          ${icon('heart')} Health Hub
        </button>
      </div>
    </header>

    ${
      editable
        ? `<section class="card">
             <div class="card-header">
               <div>
                 <h2>Add Question for Next Vet Visit</h2>
                 <p class="card-subtitle">Today’s date is automatically saved when you add a question.</p>
               </div>
             </div>
             <form id="ask-vet-add-form" class="ask-vet-add-form">
               <div class="ask-vet-add-row">
                 <input
                   type="text"
                   name="question"
                   required
                   placeholder="e.g., Should we restart Leptospirosis before summer? / Check small bump on paw…"
                   aria-label="Question for the vet"
                 >
                 <select name="category" aria-label="Question category">
                   ${QUESTION_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
                 </select>
                 <button type="submit" class="btn btn-primary">
                   ${icon('plus')} Add Question
                 </button>
               </div>
             </form>
           </section>`
        : ''
    }

    <section class="card">
      <div class="card-header">
        <div>
          <h2 style="display:flex; align-items:center; gap:8px;">
            Open Questions
            <span class="badge ${openQuestions.length ? 'badge-gold' : 'badge-neutral'}">${openQuestions.length}</span>
          </h2>
          <p class="card-subtitle">Check off a question or save the vet’s response during your visit—the response date is recorded automatically.</p>
        </div>
      </div>

      ${
        openQuestions.length
          ? `<div class="ask-vet-list">
               ${openQuestions
                 .map((q) => {
                   return `
                     <div class="ask-vet-item">
                       <div class="ask-vet-item-top">
                         <div class="ask-vet-item-head">
                           ${
                             editable
                               ? `<label class="ask-vet-check" title="Mark as answered">
                                    <input type="checkbox" data-action="ask-vet-toggle-answered" data-id="${escapeHtml(q.id)}">
                                    <span>Answered</span>
                                  </label>`
                               : ''
                           }
                           <span class="badge badge-gold">${escapeHtml(q.category || 'General')}</span>
                           <span class="field-hint tabular">Asked: ${escapeHtml(formatDate(q.dateAsked, df))}</span>
                         </div>
                         ${
                           editable
                             ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="vetQuestions" data-item-id="${escapeHtml(q.id)}" aria-label="Delete question">
                                  ${icon('trash')}
                                </button>`
                             : ''
                         }
                       </div>

                       <div class="ask-vet-question-text">${escapeHtml(q.question)}</div>

                       ${
                         editable
                           ? `<form class="ask-vet-answer-form" data-question-id="${escapeHtml(q.id)}">
                                <input
                                  type="text"
                                  name="answer"
                                  value="${escapeHtml(q.answer || '')}"
                                  placeholder="Type vet’s response / advice here…"
                                  aria-label="Vet’s response"
                                >
                                <button type="submit" class="btn btn-sm btn-primary">
                                  ${icon('check')} Save Response
                                </button>
                              </form>`
                           : ''
                       }
                     </div>
                   `;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No open questions for ${escapeHtml(pet.name)} right now.</p></div>`
      }
    </section>

    ${
      answeredQuestions.length
        ? `<section class="card">
             <div class="card-header">
               <div>
                 <h2 style="display:flex; align-items:center; gap:8px;">
                   Answered &amp; Vet Advice Log
                   <span class="badge badge-ok">${answeredQuestions.length}</span>
                 </h2>
                 <p class="card-subtitle">Past questions with the date asked and the date the vet’s response was recorded.</p>
               </div>
             </div>

             <div class="ask-vet-list">
               ${answeredQuestions
                 .map((q) => {
                   return `
                     <div class="ask-vet-item is-answered">
                       <div class="ask-vet-item-top">
                         <div class="ask-vet-item-head">
                           ${
                             editable
                               ? `<label class="ask-vet-check" title="Uncheck to reopen question">
                                    <input type="checkbox" checked data-action="ask-vet-toggle-answered" data-id="${escapeHtml(q.id)}">
                                    <span>Answered</span>
                                  </label>`
                               : `<span class="badge badge-ok">Answered</span>`
                           }
                           <span class="badge badge-neutral">${escapeHtml(q.category || 'General')}</span>
                           <span class="field-hint tabular">Asked: ${escapeHtml(formatDate(q.dateAsked, df))}</span>
                           ${q.dateAnswered ? `<span class="field-hint tabular">· Response Recorded: ${escapeHtml(formatDate(q.dateAnswered, df))}</span>` : ''}
                           ${q.vetClinic ? `<span class="field-hint">· ${escapeHtml(q.vetClinic)}</span>` : ''}
                         </div>
                         ${
                           editable
                             ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="vetQuestions" data-item-id="${escapeHtml(q.id)}" aria-label="Delete question">
                                  ${icon('trash')}
                                </button>`
                             : ''
                         }
                       </div>

                       <div class="ask-vet-question-text">${escapeHtml(q.question)}</div>
                       ${
                         q.answer
                           ? `<div class="ask-vet-answer-box"><strong>Vet’s Response:</strong> ${escapeHtml(q.answer)}</div>`
                           : `<div class="field-hint">Marked answered (no written note recorded).</div>`
                       }
                     </div>
                   `;
                 })
                 .join('')}
             </div>
           </section>`
        : ''
    }
  `;
}
