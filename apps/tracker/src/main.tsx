// SPDX-License-Identifier: Apache-2.0
// First, before @authoro/core or any schema module builds a zod schema.
import "./model/zod";
import { render } from "preact";
import { TrackerStore } from "./db/store";
import { App } from "./ui/App";
import { StoreContext } from "./ui/app-state";
import { loadFonts } from "./ui/fonts";
import css from "./ui/styles.css?inline";

const style = document.createElement("style");
style.textContent = css;
document.head.append(style);
loadFonts();

const root = document.getElementById("app")!;

function fail(message: string) {
  root.innerHTML = "";
  const box = document.createElement("main");
  const heading = document.createElement("h1");
  heading.textContent = "The tracker can't open its storage";
  const text = document.createElement("p");
  text.textContent = message;
  const hint = document.createElement("p");
  hint.textContent =
    "Private browsing and some browser settings block the storage the tracker needs. Try a normal window, another browser, or https://authoro.net/app/.";
  box.append(heading, text, hint);
  root.append(box);
}

TrackerStore.open()
  .then((store) => {
    render(
      <StoreContext.Provider value={store}>
        <App />
      </StoreContext.Provider>,
      root,
    );
  })
  .catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
