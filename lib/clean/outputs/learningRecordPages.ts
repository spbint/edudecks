import { beginText, endText, setCharacterSpacing, pushGraphicsState, rectangle, clip, endPath, popGraphicsState, beginMarkedContent, degrees, endMarkedContent, PDFDocument, PDFFont, PDFImage, PDFName, PDFNumber, PDFOperator, PDFOperatorNames, PDFPage, PDFRef, PDFString, PDFHexString, rgb, StandardFonts } from "pdf-lib";

const ink = rgb(23/255, 32/255, 75/255);
const muted = rgb(.26, .32, .42);
const blue = rgb(38/255, 77/255, 194/255);
const rule = rgb(.79, .82, .87);
const margin = 48;
const width = 595.28;
const height = 841.89;
const floor = 65;
const innerWidth = width - 2 * margin;
type Mark = "P" | "H1" | "H2" | "H3" | "Figure";

async function brandAsset(path: string) {
  const response = await fetch(path, { cache: "force-cache" });
  if (!response.ok) throw new Error("The report branding did not load. Please retry.");
  return response.arrayBuffer();
}

export async function learningRecordBrand(doc: PDFDocument) {
  if (typeof window === "undefined") {
    return { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold), extra: await doc.embedFont(StandardFonts.HelveticaBold), symbol: null, wordmark: null };
  }
  const [{ default: fontkit }, regular, bold, extra, symbol, wordmark] = await Promise.all([
    import("@pdf-lib/fontkit"), brandAsset("/fonts/nunito-report-regular.ttf"), brandAsset("/fonts/nunito-report-bold.ttf"),
    brandAsset("/fonts/nunito-report-extrabold.ttf"), brandAsset("/branding/open-turn.png"), brandAsset("/branding/mylearna-wordmark.png"),
  ]);
  doc.registerFontkit(fontkit);
  return { regular: await doc.embedFont(regular, { subset: true }), bold: await doc.embedFont(bold, { subset: true }),
    extra: await doc.embedFont(extra, { subset: true }), symbol: await doc.embedPng(symbol), wordmark: await doc.embedPng(wordmark) };
}

function wrap(value: string, font: PDFFont, size: number, max = innerWidth) {
  const lines: string[] = [];
  for (const paragraph of value.replace(/\r\n?/g, "\n").split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && font.widthOfTextAtSize(line + " " + word, size) > max) { lines.push(line); line = ""; }
      if (font.widthOfTextAtSize(word, size) <= max) { line = line ? line + " " + word : word; continue; }
      for (const letter of word) {
        if (line && font.widthOfTextAtSize(line + letter, size) > max) { lines.push(line); line = ""; }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}

type Part = { value: string; size: number; font?: "extra" | "bold" | "regular"; tint?: "ink" | "muted" | "blue";
  role?: Mark; after?: number; leading?: number };
type Column = { x: number; width: number; parts: Part[] };
export type Note = { title: string; value: string; quote?: boolean };
type Brand = Awaited<ReturnType<typeof learningRecordBrand>>;

export class LearningRecordPages {
  private page!: PDFPage;
  private y = 0;
  private readonly structure: PDFRef;
  private readonly documentTag: PDFRef;
  private readonly elements: PDFRef[] = [];
  private readonly pages: PDFRef[][] = [];
  private readonly links: { page: PDFPage; top: number; target: string }[] = [];
  private readonly anchors = new Map<string, { page: PDFPage; top: number }>();

  constructor(private doc: PDFDocument, private brand: Brand, private footerLabel: string, private status: string) {
    this.structure = doc.context.nextRef();
    this.documentTag = doc.context.nextRef();
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage([width, height]);
    this.page.node.set(PDFName.of("StructParents"), PDFNumber.of(this.pages.length));
    this.pages.push([]);
    this.page.pushOperators(beginMarkedContent(PDFName.of("Artifact")));
    if (this.brand.symbol && this.brand.wordmark) {
      this.page.drawImage(this.brand.symbol, { x: margin, y: height - 64, width: 33, height: 19 });
      this.page.drawImage(this.brand.wordmark, { x: margin+39, y: height - 57, width: 68, height: 14.5 });
      this.page.drawText("Homeschool", { x: margin+39, y: height - 65, size: 6.9, font: this.brand.extra, color: muted });
    } else this.page.drawText("MyLearna Homeschool", { x: margin, y: height - 51, size: 14, font: this.brand.bold, color: ink });
    this.rightText(this.page, this.status, height - 57, 9, true);
    this.page.drawLine({ start: { x: margin, y: height-82 }, end: { x: width-margin, y: height-82 }, thickness: .7, color: rule });
    this.page.pushOperators(endMarkedContent());
    this.y = height - 108;
  }

  private marked(role: Mark, paint: () => void, alt?: string) {
    const context = this.doc.context;
    const list = this.pages[this.pages.length-1];
    const mcid = list.length;
    const element = context.register(context.obj({ Type: "StructElem", S: role, P: this.documentTag, Pg: this.page.ref, K: mcid,
      ...(alt ? { Alt: PDFHexString.fromText(alt) } : {}) }));
    list.push(element); this.elements.push(element);
    this.page.pushOperators(PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [PDFName.of(role), context.obj({ MCID: mcid }).toString()]));
    paint();
    this.page.pushOperators(endMarkedContent());
  }

  space(points: number) { this.y -= points; }
  reserve(points: number) { if (this.y - points < floor) this.newPage(); }
  anchor(id: string) { this.anchors.set(id, { page: this.page, top: this.y + 13 }); }
  private rightText(page: PDFPage, value: string, y: number, size: number, bold = false) {
    const font = bold ? this.brand.extra : this.brand.regular;
    page.drawText(value, { x: width - margin - font.widthOfTextAtSize(value, size), y, size, font, color: muted });
  }

  workSampleLink(target: string) {
    this.links.push({ page: this.page, top: this.y, target });
  }

  rule(strong = false) {
    this.page.drawLine({ start: { x: margin, y: this.y }, end: { x: width-margin, y: this.y },
      color: strong ? ink : rule, thickness: strong ? 1.1 : 0.8 });
  }

  label(value: string) { this.text(value.toLocaleUpperCase("en-AU"), "P", 9.1, "blue", true); }

  coverTitle(name: string) {
    this.text(name + "’s\nlearning record", "H1", 43, "ink", false, 1.035);
  }

  sectionTitle(label: string, title: string) {
    this.reserve(75); this.label(label); this.space(5); this.text(title, "H2", 29, "ink", false, 1.17);
  }


  text(value: string, role: Mark = "P", size = 11.5, tint: "ink" | "muted" | "blue" = "ink", bold = false, leading = 1.43) {
    if (!value.trim()) return;
    const font = bold ? this.brand.extra : role.startsWith("H") ? this.brand.bold : this.brand.regular;
    const step = size * leading;
    const lines = wrap(value.normalize("NFC"), font, size);
    let idx = 0;
    while (idx < lines.length) {
      this.reserve(step);
      const count = Math.max(1, Math.min(lines.length-idx, Math.floor((this.y-floor)/step)));
      this.marked(role, () => {
        const tracking = role === "H1" ? -1.7 : role === "H2" && size === 29 ? -1 : 0;
        if (tracking) this.page.pushOperators(pushGraphicsState(), beginText(), setCharacterSpacing(tracking), endText());
        for (const line of lines.slice(idx, idx+count)) {
          if (line) this.page.drawText(line, { x: margin, y: this.y - size, size, font, color: tint === "ink" ? ink : tint === "muted" ? muted : blue });
          this.y -= step;
        }
        if (tracking) this.page.pushOperators(popGraphicsState());
      });
      idx += count;
    }
  }

  block(heading: string, body: string, attribution?: string | null) {
    if (!body.trim()) return;
    this.reserve(44); this.text(heading, "H3", 12); this.text(body);
    if (attribution) this.text(attribution, "P", 9, "muted");
    this.space(9);
  }

  private framedImage(image: PDFImage, alt: string, left: number, top: number, boxWidth: number,
                      boxHeight: number, turns: number, cover = false, inset = 0) {
    const angle = ((turns % 4) + 4) % 4;
    const upright = angle % 2 === 0;
    const sw = upright ? image.width : image.height, sh = upright ? image.height : image.width;
    const scale = (cover ? Math.max : Math.min)((boxWidth - 2*inset)/sw, (boxHeight - 2*inset)/sh);
    const w = image.width * scale, h = image.height * scale;
    const x = left + (boxWidth - sw*scale)/2;
    // The approved cover uses a shallow crop near the top of an upright journal image.
    const overflow = sh*scale - boxHeight;
    const y = top - boxHeight - (cover && overflow > 0 ? overflow - Math.min(overflow, boxWidth*.033) : overflow/2);
    const offsets = [[0,0], [0,w], [w,h], [h,0]];
    this.marked("Figure", () => {
      this.page.drawRectangle({x:left, y:top-boxHeight, width:boxWidth, height:boxHeight, color:rgb(.934,.945,.965)});
      this.page.pushOperators(pushGraphicsState(), rectangle(left, top-boxHeight, boxWidth, boxHeight), clip(), endPath());
      this.page.drawImage(image, {x:x+offsets[angle][0], y:y+offsets[angle][1], width:w, height:h, rotate:degrees(-90*angle)});
      this.page.pushOperators(popGraphicsState());
    }, alt || "Journal work sample");
  }

  plate(image: PDFImage, alt: string, turns: number, cover = false) {
    const h = cover ? 221 : 386;
    this.reserve(h + 22);
    this.framedImage(image, alt, margin, this.y, innerWidth, h, turns, cover, cover ? 0 : 8);
    this.y -= h + 7;
  }

  caption(lead: string, detail: string) {
    const fontSize = 9.3;
    const rest = " · " + detail;
    const leadWidth = this.brand.extra.widthOfTextAtSize(lead, fontSize);
    if (leadWidth + this.brand.regular.widthOfTextAtSize(rest, fontSize) > innerWidth) {
      this.text(lead + rest, "P", fontSize, "muted");
      return;
    }
    this.reserve(14);
    this.marked("P", () => {
      this.page.drawText(lead,{x:margin,y:this.y-fontSize,size:fontSize,font:this.brand.extra,color:ink});
      this.page.drawText(rest,{x:margin+leadWidth,y:this.y-fontSize,size:fontSize,font:this.brand.regular,color:muted});
    });
    this.space(14);
  }

  private measure(column: Column) {
    return column.parts.filter(part => part.value.trim()).map(part => {
      const font = this.brand[part.font ?? "regular"];
      const lines = wrap(part.value.normalize("NFC"), font, part.size, column.width);
      return { ...part, font, lines, step: part.size * (part.leading ?? 1.4) };
    });
  }

  columns(columns: Column[], options: { divider?: number } = {}) {
    const measured = columns.map(column => this.measure(column));
    const heights = measured.map(parts => parts.reduce((sum, p) => sum+p.lines.length*p.step+(p.after ?? 0), 0));
    const h = Math.max(0, ...heights);
    // Unbounded family-authored text can continue over multiple pages in reading order.
    if (h > height - 110 - floor) {
      for (const column of columns) for (const part of column.parts) {
        this.text(part.value, part.role ?? "P", part.size, part.tint, part.font === "extra"); this.space(part.after ?? 0);
      }
      return;
    }
    this.reserve(h);
    if (options.divider) this.page.drawLine({start:{x:options.divider,y:this.y},end:{x:options.divider,y:this.y-h},color:rule,thickness:.8});
    columns.forEach((column, i) => {
      let cursor = this.y;
      for (const part of measured[i]) {
        this.marked(part.role ?? "P", () => {
          for (const line of part.lines) {
            if (line) this.page.drawText(line, {x:column.x, y:cursor-part.size, size:part.size, font:part.font,
              color:part.tint === "blue" ? blue : part.tint === "muted" ? muted : ink});
            cursor -= part.step;
          }
        });
        cursor -= part.after ?? 0;
      }
    });
    this.y -= h;
  }

  coverDetails(summary: string, description: string, dates: [string, string][]) {
    const left: Part[] = [
      {value:"INSIDE THIS RECORD", size:9.1, font:"extra", tint:"blue", after:6},
      {value:summary, role:"H2", size:16, font:"extra", after:5},
      {value:description, size:11.6},
    ];
    const right: Part[] = dates.filter(([,value]) => value).flatMap(([label,value]) => [
      {value:label, size:9, font:"extra", tint:"muted"},
      {value, size:11.4, font:"bold", after:10},
    ]);
    this.reserve(157); this.rule(true); this.space(16);
    this.columns([{x:margin,width:244,parts:left},{x:338,width:width-margin-338,parts:right}], {divider:321});
  }

  notes(notes: Note[], compact = false, thumbnail?: {image: PDFImage; alt: string; turns: number},
        intro?: Part[]) {
    const x2 = compact && thumbnail ? 223 : 309;
    const leftWidth = x2-margin-16;
    const rightWidth = (compact && thumbnail ? width-margin-156 : width-margin)-x2;
    const parts = (notes: Note[]): Part[] => notes.flatMap(note => [
      {value:note.title, size:compact ? 9.2 : 10, font:"extra", tint:"muted", after:3},
      {value:note.value, size:compact ? 11.6 : 12.5, font:note.quote && !compact ? "bold" : "regular", after:6},
    ]);
    if (intro?.length) {
      const textWidth = thumbnail ? innerWidth-158 : innerWidth;
      const introColumn = {x:margin,width:textWidth,parts:intro};
      const introHeight = this.measure(introColumn).reduce((n,p) => n+p.lines.length*p.step+(p.after ?? 0),0);
      const columns = [{x:margin,width:leftWidth,parts:parts(notes.slice(0,1))},
        {x:x2,width:rightWidth,parts:parts(notes.slice(1))}];
      const bodyHeight = Math.max(...columns.map(column => this.measure(column).reduce((n,p) => n+p.lines.length*p.step+(p.after ?? 0),0)));
      this.reserve(30+Math.max(introHeight+bodyHeight,thumbnail ? 155 : 0));
      this.rule(); this.space(16);
      const start = this.y;
      this.columns([introColumn]);
      this.columns(columns);
      if (thumbnail) {
        this.framedImage(thumbnail.image, thumbnail.alt, width-margin-139, start, 139, 134, thumbnail.turns);
        this.marked("P", () => this.page.drawText("Image filed with this entry", {x:width-margin-139, y:start-147, font:this.brand.regular,size:8.8,color:muted}));
        this.y = Math.min(this.y,start-155);
      }
      return;
    }
    this.columns([{x:margin,width:leftWidth,parts:parts(notes.slice(0,1))},
      {x:x2,width:rightWidth,parts:parts(notes.slice(1))}]);
  }

  reviewNote(value: string) {
    const lines = wrap(value, this.brand.regular, 10.3, innerWidth-28);
    const h = 24+lines.length*14.7;
    this.reserve(h); this.page.drawRectangle({x:margin,y:this.y-h,width:innerWidth,height:h,color:rgb(.945,.96,1)});
    this.page.drawRectangle({x:margin,y:this.y-h,width:2.4,height:h,color:blue});
    this.space(7);
    this.columns([{x:margin+13,width:innerWidth-28,parts:[
      {value:"Parent review before sharing",size:10.3,font:"extra"}, {value,size:10.3,leading:1.43},
    ]}]);
    this.space(4);
  }

  finish() {
    const c = this.doc.context;
    const pdfPages = this.doc.getPages();
    pdfPages.forEach((p, index) => {
      p.pushOperators(beginMarkedContent(PDFName.of("Artifact")));
      p.drawLine({ start: { x: margin, y: 54 }, end: { x: width-margin, y: 54 }, thickness: .6, color: rule });
      const label = wrap(this.footerLabel, this.brand.regular, 8.7, innerWidth-145)[0];
      p.drawText(label, {x:margin, y:35, size:8.7, font:this.brand.regular, color:muted});
      this.rightText(p, `Learning record   /   ${index+1} of ${pdfPages.length}`, 35, 8.7);
      p.pushOperators(endMarkedContent());
    });
    for (const link of this.links) {
      const dest = this.anchors.get(link.target);
      if (!dest) continue;
      const number = pdfPages.indexOf(dest.page) + 1;
      this.rightText(link.page, `Full work sample · p. ${number}`, link.top-11, 10, true);
      link.page.node.addAnnot(c.register(c.obj({ Type: "Annot", Subtype: "Link", Rect: [width-margin-125,link.top-17,width-margin,link.top],
        Border: [0,0,0], Dest: [dest.page.ref,"XYZ",margin,dest.top,null], Contents: PDFString.of("Open work sample") })));
    }
    c.assign(this.documentTag, c.obj({ Type: "StructElem", S: "Document", P: this.structure, K: this.elements }));
    const nums = this.pages.flatMap((refs, i) => [PDFNumber.of(i), c.obj(refs)]);
    c.assign(this.structure, c.obj({ Type: "StructTreeRoot", K: [this.documentTag], ParentTree: c.register(c.obj({ Nums: nums })), ParentTreeNextKey: this.pages.length }));
    this.doc.catalog.set(PDFName.of("StructTreeRoot"), this.structure);
    this.doc.catalog.set(PDFName.of("MarkInfo"), c.obj({ Marked: true }));
  }
}
