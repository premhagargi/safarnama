import fs from "node:fs";
import path from "node:path";

function getUserHtml() {
  const filePath = path.join(process.cwd(), "public", "index.html");
  const raw = fs.readFileSync(filePath, "utf8");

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
          dangerouslySetInnerHTML={{ __html: styleCss }}
        />
      )}
      <div
        id="launch-user-content"
        style={{ display: "contents" }}
        dangerouslySetInnerHTML={{ __html: bodyHtml }}
      />
      {scriptJs && (
        <script
          id="launch-user-script"
          dangerouslySetInnerHTML={{ __html: scriptJs }}
        />
      )}
    </>
  );
}
