// SPDX-License-Identifier: Apache-2.0
/** Pick a level of AI for one part of a song, each shown as the strip it draws. */
import { stripSample } from "@authoro/splitmark";
import { LEVEL_CHOICES, NOT_DECLARED, type LevelChoice } from "../model/splitmark";

export function LevelPicker(props: {
  legend?: string;
  name: string;
  value: LevelChoice | null;
  onChange: (value: LevelChoice) => void;
}) {
  return (
    <fieldset>
      {props.legend && <legend>{props.legend}</legend>}
      <div class="levels">
        {LEVEL_CHOICES.map(({ value, label }) => (
          <label class="choice" key={value}>
            <input
              type="radio"
              name={props.name}
              value={value}
              checked={props.value === value}
              onChange={() => props.onChange(value)}
            />
            <span>{label}</span>
            <svg
              viewBox="0 0 200 22"
              aria-hidden="true"
              fill="currentColor"
              dangerouslySetInnerHTML={{
                __html: stripSample(value === NOT_DECLARED ? undefined : value, `${props.name}-${value}`),
              }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
