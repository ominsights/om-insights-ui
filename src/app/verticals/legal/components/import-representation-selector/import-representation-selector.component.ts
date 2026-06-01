import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import {
  LegalMatterImportPartyOption,
  LegalMatterImportPartySelectionOptions,
  LegalMatterRepresentationSelectionPayload,
  LegalRepresentationSide,
} from '../../models/legal-matter.model';

@Component({
  selector: 'app-import-representation-selector',
  standalone: true,
  imports: [NgClass],
  templateUrl: './import-representation-selector.component.html',
  styleUrls: ['./import-representation-selector.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportRepresentationSelectorComponent {
  readonly sides: readonly LegalRepresentationSide[] = ['petitioner', 'respondent'];
  readonly options = input.required<LegalMatterImportPartySelectionOptions>();
  readonly selection = input<LegalMatterRepresentationSelectionPayload | null>(null);
  readonly selectionChange = output<LegalMatterRepresentationSelectionPayload | null>();
  private readonly activeSide = signal<LegalRepresentationSide | null>(null);
  private readonly expandedSides = signal<Record<LegalRepresentationSide, boolean>>({
    petitioner: false,
    respondent: false,
  });

  readonly petitionerRefs = computed(() => this.options().petitioners.map(party => party.party_ref));
  readonly respondentRefs = computed(() => this.options().respondents.map(party => party.party_ref));
  readonly selectedSide = computed<LegalRepresentationSide | null>(() => this.selection()?.represented_side ?? this.activeSide());

  isSelected(partyRef: string): boolean {
    return this.selection()?.selected_party_refs.includes(partyRef) ?? false;
  }

  chooseSide(side: LegalRepresentationSide): void {
    this.activeSide.set(side);
    const current = this.selection();
    if (current && current.represented_side !== side) {
      this.selectionChange.emit(null);
    }
  }

  toggleParty(side: LegalRepresentationSide, party: LegalMatterImportPartyOption): void {
    this.activeSide.set(side);
    const current = this.selection();
    const currentRefs = current?.represented_side === side ? current.selected_party_refs : [];
    const selected = currentRefs.includes(party.party_ref)
      ? currentRefs.filter(ref => ref !== party.party_ref)
      : [...currentRefs, party.party_ref];
    this.emitSelection(side, selected);
  }

  toggleAll(side: LegalRepresentationSide): void {
    this.activeSide.set(side);
    const refs = side === 'petitioner' ? this.petitionerRefs() : this.respondentRefs();
    if (this.allSelected(side)) {
      this.selectionChange.emit(null);
      return;
    }
    this.emitSelection(side, refs, 'all_on_side');
  }

  clear(): void {
    this.selectionChange.emit(null);
  }

  partyLabel(side: LegalRepresentationSide, party: LegalMatterImportPartyOption): string {
    return `${side === 'petitioner' ? 'P' : 'R'}${party.ordinal}`;
  }

  partiesFor(side: LegalRepresentationSide): LegalMatterImportPartyOption[] {
    return side === 'petitioner' ? this.options().petitioners : this.options().respondents;
  }

  visibleParties(side: LegalRepresentationSide): LegalMatterImportPartyOption[] {
    const parties = this.partiesFor(side);
    return this.isExpanded(side) ? parties : parties.slice(0, 5);
  }

  partyCount(side: LegalRepresentationSide): number {
    return this.partiesFor(side).length;
  }

  hasHiddenParties(side: LegalRepresentationSide): boolean {
    return this.partyCount(side) > 5 && !this.isExpanded(side);
  }

  showAll(side: LegalRepresentationSide): void {
    this.expandedSides.update(value => ({ ...value, [side]: true }));
  }

  isExpanded(side: LegalRepresentationSide): boolean {
    return this.expandedSides()[side];
  }

  sideTitle(side: LegalRepresentationSide): string {
    return side === 'petitioner' ? 'Petitioner side' : 'Respondent side';
  }

  allLabel(side: LegalRepresentationSide): string {
    return side === 'petitioner' ? 'All petitioners' : 'All respondents';
  }

  selectedSummary(side: LegalRepresentationSide): string | null {
    const current = this.selection();
    if (!current || current.represented_side !== side) {
      return null;
    }
    return current.selection_mode === 'all_on_side'
      ? 'All selected'
      : `${current.selected_party_refs.length} selected`;
  }

  allSelected(side: LegalRepresentationSide): boolean {
    const current = this.selection();
    if (!current || current.represented_side !== side) {
      return false;
    }
    const refs = side === 'petitioner' ? this.petitionerRefs() : this.respondentRefs();
    return refs.length > 0 && refs.every(ref => current.selected_party_refs.includes(ref));
  }

  private emitSelection(
    side: LegalRepresentationSide,
    selectedRefs: string[],
    forcedMode?: LegalMatterRepresentationSelectionPayload['selection_mode'],
  ): void {
    if (!selectedRefs.length) {
      this.selectionChange.emit(null);
      return;
    }
    const allRefs = side === 'petitioner' ? this.petitionerRefs() : this.respondentRefs();
    const uniqueRefs = [...new Set(selectedRefs.filter(ref => allRefs.includes(ref)))];
    if (!uniqueRefs.length) {
      this.selectionChange.emit(null);
      return;
    }
    const selectionMode = forcedMode
      ?? (uniqueRefs.length === 1
        ? 'single'
        : uniqueRefs.length === allRefs.length
          ? 'all_on_side'
          : 'multiple');
    this.selectionChange.emit({
      represented_side: side,
      selected_party_refs: uniqueRefs,
      selection_mode: selectionMode,
    });
  }
}
