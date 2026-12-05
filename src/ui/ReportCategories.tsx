/**
 * Why something is reported (decision 26), shown only for an instance that
 * publishes rules: a radio per category, and under "Breaks server rules" the
 * rules as checkboxes. Presentational.
 */
import type { JSX } from 'react';

import { CheckList } from './CheckList';
import { RadioFieldset } from './RadioFieldset';
import type { ReportDraft, ReportRule } from './reportTypes';
import { useT } from '../i18n/I18nProvider';
import type { ReportCategory } from '../lib/report';

/** The categories, in the order shown. */
const CATEGORIES: readonly ReportCategory[] = ['spam', 'violation', 'legal', 'other'];

/** Props of {@link ReportCategories}. */
export type ReportCategoriesProps = {
  readonly rules: readonly ReportRule[];
  readonly draft: ReportDraft;
  readonly onChange: (patch: Partial<ReportDraft>) => void;
};

/** The category radios, with the rules when one is broken; nothing without rules. */
export function ReportCategories(props: ReportCategoriesProps): JSX.Element | null {
  const { rules, draft, onChange } = props;
  const t = useT();
  if (rules.length === 0) {
    return null;
  }
  return (
    <>
      <RadioFieldset
        legend={t('ui.report_dialog.categories')}
        name="category"
        onChange={(value) => {
          for (const category of CATEGORIES.filter((one) => one === value)) {
            onChange({ category });
          }
        }}
        options={CATEGORIES.map((value) => ({
          value,
          label: t(`ui.report_dialog.category_${value}`),
        }))}
        value={draft.category}
      />
      {draft.category === 'violation' ? (
        <CheckList
          checked={draft.ruleIds}
          legend={t('ui.report_dialog.rules')}
          onChange={(ruleIds) => {
            onChange({ ruleIds });
          }}
          options={rules.map((rule) => ({ value: rule.id, label: rule.text, hint: rule.hint }))}
        />
      ) : null}
    </>
  );
}
