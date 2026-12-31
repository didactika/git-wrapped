import { initials } from './rule-help';
import type { Person } from './rule-help.types';
import { Combo } from '../../../ui/combo';
import { Icon } from '../../../ui/icons';
import { Switch } from '../../../ui/kit';
import { Block, useT } from './kit';

/** The people a badge is granted to by hand. */
export function ByHand({
  value,
  people,
  onChange,
  error,
}: {
  value: unknown;
  people: readonly Person[] | null;
  onChange: (v: string[] | undefined) => void;
  error: boolean;
}) {
  const t = useT();
  const on = Array.isArray(value);
  const chosen = (on ? value : []).map(String);
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const name = (id: string) => people?.find((p) => p.id === id)?.name ?? id;
  return (
    <Block title={t('adm.ed.byHand')}>
      <Switch label={t('adm.ed.byHandSwitch')} checked={on} onChange={(v) => onChange(v ? [] : undefined)} />
      {on && (
        <>
          <Combo
            label={t('adm.ed.pickPeople')}
            values={chosen}
            onPick={toggle}
            searchLabel={t('adm.ed.peopleSearch')}
            emptyLabel={t('adm.ed.nothing')}
            options={(people ?? []).map((p) => ({ value: p.id, label: p.name }))}
          >
            {chosen.length ? t('adm.ed.peopleN', { n: chosen.length }) : t('adm.ed.pickPeople')}
          </Combo>
          {chosen.length > 0 && (
            <ul class="who-chips">
              {chosen.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    class="chip person-chip"
                    onClick={() => toggle(id)}
                    aria-label={t('adm.ed.removePerson', { name: name(id) })}
                  >
                    <span class="person-ini" aria-hidden="true">
                      {initials(name(id))}
                    </span>
                    <span class="who-name">{name(id)}</span>
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <p class="form-error" role="alert">
              {t('adm.rule.err.people')}
            </p>
          )}
        </>
      )}
    </Block>
  );
}
