import fs from "node:fs";
import path from "node:path";
import { HomeScriptLoader } from "@/components/home/HomeScriptLoader";

function getUserHtml() {
  const filePath = path.join(process.cwd(), "public", "index.html");
  const raw = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");

  const styleMatch = raw.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

  const styleCss = styleMatch ? styleMatch[1] : "";
  const bodyInner = bodyMatch ? bodyMatch[1] : "";

  const scriptMatch = bodyInner.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
  const scriptJs = scriptMatch ? scriptMatch[1] : "";
  const bodyHtml = bodyInner
    .replace(/<script[^>]*>[\s\S]*?<\/script>/i, "")
    .trim();

  return { styleCss, bodyHtml, scriptJs };
}

export default function LaunchHomePage() {
  const { styleCss, bodyHtml, scriptJs } = getUserHtml();

  return (
    <>
      {styleCss && (
        <style
          id="launch-user-styles"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: styleCss }}
        />
      )}
      <div
        id="launch-user-content"
        style={{ display: "contents" }}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: bodyHtml }}
      />
      <HomeScriptLoader scriptJs={scriptJs} />
      {scriptJs && (
        <script
          id="launch-user-script"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: scriptJs }}
        />
      )}
    </>
  );
}
