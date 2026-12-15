import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  canvasToPngBlob,
  downloadBlob,
  isAcceptedImage,
  isFileWithinSizeLimit,
  loadImageBitmap,
  makeDownloadName,
  renderBleedImage,
  type ExtendMode,
} from "./lib/bleed";
import {
  bandDetail,
  bandLabel,
  buildReport,
  dpiOffsetTone,
  type ImageFit,
  type ResolutionReport,
} from "./lib/dpi";
import {
  BLEED_PRESETS,
  DEFAULT_BLEED_IN,
  TRIM_PRESETS,
  matchTrimPreset,
} from "./lib/presets";
import {
  formatDpi,
  formatSize,
  inchesToUnit,
  roundDisplay,
  unitToInches,
  type LengthUnit,
} from "./lib/units";

const PREVIEW_MAX_SIDE = 1400;

type SourceImage = {
  bitmap: ImageBitmap;
  name: string;
  width: number;
  height: number;
};

export function App() {
  const fileInputId = useId();
  const [unit, setUnit] = useState<LengthUnit>("in");
  const [trimWidthIn, setTrimWidthIn] = useState(4);
  const [trimHeightIn, setTrimHeightIn] = useState(6);
  const [bleedIn, setBleedIn] = useState(DEFAULT_BLEED_IN);
  const [fit, setFit] = useState<ImageFit>("cover");
  const [extend, setExtend] = useState<ExtendMode>("mirror");
  const [source, setSource] = useState<SourceImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [widthInput, setWidthInput] = useState("4");
  const [heightInput, setHeightInput] = useState("6");
  const [bleedInput, setBleedInput] = useState("0.125");
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<SourceImage | null>(null);
  const [previewLayout, setPreviewLayout] = useState<{
    outW: number;
    outH: number;
    trimPxW: number;
    trimPxH: number;
    bleedPxX: number;
    bleedPxY: number;
  } | null>(null);

  const report: ResolutionReport | null = useMemo(() => {
    if (!source) {
      return null;
    }
    return buildReport(
      source.width,
      source.height,
      trimWidthIn,
      trimHeightIn,
      bleedIn,
      fit,
    );
  }, [source, trimWidthIn, trimHeightIn, bleedIn, fit]);

  sourceRef.current = source;

  const replaceSource = useCallback((next: SourceImage | null) => {
    setSource((prev) => {
      prev?.bitmap.close();
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      sourceRef.current?.bitmap.close();
    };
  }, []);

  useEffect(() => {
    setWidthInput(roundDisplay(inchesToUnit(trimWidthIn, unit), unit));
    setHeightInput(roundDisplay(inchesToUnit(trimHeightIn, unit), unit));
    setBleedInput(roundDisplay(inchesToUnit(bleedIn, unit), unit));
  }, [trimWidthIn, trimHeightIn, bleedIn, unit]);

  const openFile = useCallback(
    async (file: File | undefined) => {
      if (!file) {
        return;
      }
      if (!isFileWithinSizeLimit(file)) {
        setError(
          "This file is larger than 1 MB. Select an image of 1 MB or less. The app did not load the file.",
        );
        return;
      }
      if (!isAcceptedImage(file)) {
        setError("This file type is not supported. Use PNG, JPEG, or WebP.");
        return;
      }
      try {
        const bitmap = await loadImageBitmap(file);
        setError(null);
        replaceSource({
          bitmap,
          name: file.name,
          width: bitmap.width,
          height: bitmap.height,
        });
      } catch {
        setError("The app cannot read this image. Use a PNG, JPEG, or WebP file.");
      }
    },
    [replaceSource],
  );

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !source || !report) {
      setPreviewLayout(null);
      return;
    }
    const rendered = renderBleedImage(source.bitmap, report.outputDpi, {
      trimWidthIn,
      trimHeightIn,
      bleedIn,
      fit,
      extend,
      maxSide: PREVIEW_MAX_SIDE,
    });
    canvas.width = rendered.outW;
    canvas.height = rendered.outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, rendered.outW, rendered.outH);
    ctx.drawImage(rendered.canvas, 0, 0);
    setPreviewLayout({
      outW: rendered.outW,
      outH: rendered.outH,
      trimPxW: rendered.trimPxW,
      trimPxH: rendered.trimPxH,
      bleedPxX: rendered.bleedPxX,
      bleedPxY: rendered.bleedPxY,
    });
  }, [source, report, trimWidthIn, trimHeightIn, bleedIn, fit, extend]);

  const onDownload = useCallback(async () => {
    if (!source || !report) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const rendered = renderBleedImage(source.bitmap, report.outputDpi, {
        trimWidthIn,
        trimHeightIn,
        bleedIn,
        fit,
        extend,
      });
      const blob = await canvasToPngBlob(rendered.canvas);
      downloadBlob(
        blob,
        makeDownloadName(source.name, trimWidthIn, trimHeightIn, bleedIn),
      );
    } catch {
      setError("The app cannot create the PNG file.");
    } finally {
      setBusy(false);
    }
  }, [source, report, trimWidthIn, trimHeightIn, bleedIn, fit, extend]);

  const presetId = matchTrimPreset(trimWidthIn, trimHeightIn);

  function applyPreset(widthIn: number, heightIn: number) {
    setTrimWidthIn(widthIn);
    setTrimHeightIn(heightIn);
  }

  function onTrimField(which: "width" | "height", raw: string) {
    if (which === "width") {
      setWidthInput(raw);
    } else {
      setHeightInput(raw);
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) {
      return;
    }
    const inches = unitToInches(value, unit);
    if (which === "width") {
      setTrimWidthIn(inches);
    } else {
      setTrimHeightIn(inches);
    }
  }

  function onBleedField(raw: string) {
    setBleedInput(raw);
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      return;
    }
    setBleedIn(unitToInches(value, unit));
  }

  function swapTrim() {
    setTrimWidthIn(trimHeightIn);
    setTrimHeightIn(trimWidthIn);
  }

  const viewBox = previewLayout
    ? `0 0 ${previewLayout.outW} ${previewLayout.outH}`
    : "0 0 100 100";
  const trimRect = previewLayout
    ? {
        x: previewLayout.bleedPxX,
        y: previewLayout.bleedPxY,
        w: previewLayout.trimPxW,
        h: previewLayout.trimPxH,
      }
    : null;

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <main id="main">
      <header className="masthead">
        <div>
          <p className="kicker">Prepress job ticket</p>
          <h1>Make it Bleed</h1>
          <p className="lede">
            Add bleed to an image. Check the print resolution. The printer can
            then cut the paper without a white edge.
          </p>
        </div>
        <p className="privacy">
          The image stays in your browser. The app does not send the image to a
          server.
        </p>
      </header>

      <div className="layout">
        <form
          className="ticket"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="ticket-head">
            <h2>Job ticket</h2>
            <span className="ticket-no">MIB-001</span>
          </div>

          <section className="section" aria-labelledby="image-heading">
            <h3 id="image-heading">1. Image</h3>
            <p className="hint">
              Select a PNG, JPEG, or WebP file of 1 MB or less. The app does
              not change the original file.
            </p>
            <input
              id={fileInputId}
              className="file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                void openFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <label
              className="drop"
              htmlFor={fileInputId}
              data-active={dragActive ? "true" : "false"}
              onDragEnter={(event: DragEvent) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(event: DragEvent) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(event: DragEvent) => {
                event.preventDefault();
                setDragActive(false);
              }}
              onDrop={(event: DragEvent) => {
                event.preventDefault();
                setDragActive(false);
                void openFile(event.dataTransfer.files?.[0]);
              }}
            >
              <p className="drop-title">Drop an image here, or select a file.</p>
              <span>PNG, JPEG, or WebP. Maximum size is 1 MB.</span>
            </label>
            {source ? (
              <p className="filename">
                Selected file: {source.name} ({source.width} × {source.height} px)
              </p>
            ) : null}
            {error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : null}
          </section>

          <section className="section" aria-labelledby="trim-heading">
            <h3 id="trim-heading">2. Trim size</h3>
            <p className="hint">
              Trim size is the final size after the printer cuts the paper.
            </p>
            <div className="presets" role="group" aria-label="Trim size presets">
              {TRIM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="pill"
                  aria-pressed={presetId === preset.id}
                  onClick={() => applyPreset(preset.widthIn, preset.heightIn)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="fields">
              <div className="field">
                <label htmlFor="trim-width">Width ({unit})</label>
                <input
                  id="trim-width"
                  type="number"
                  min={unit === "mm" ? 10 : 0.5}
                  step={unit === "mm" ? 0.1 : 0.01}
                  value={widthInput}
                  onChange={(event) => onTrimField("width", event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="trim-height">Height ({unit})</label>
                <input
                  id="trim-height"
                  type="number"
                  min={unit === "mm" ? 10 : 0.5}
                  step={unit === "mm" ? 0.1 : 0.01}
                  value={heightInput}
                  onChange={(event) => onTrimField("height", event.target.value)}
                />
              </div>
            </div>
            <div className="inline-actions">
              <div className="field">
                <label htmlFor="unit">Unit</label>
                <select
                  id="unit"
                  value={unit}
                  onChange={(event) =>
                    setUnit(event.target.value as LengthUnit)
                  }
                >
                  <option value="in">Inches</option>
                  <option value="mm">Millimeters</option>
                </select>
              </div>
              <button type="button" className="ghost" onClick={swapTrim}>
                Swap width and height
              </button>
            </div>
          </section>

          <section className="section" aria-labelledby="bleed-heading">
            <h3 id="bleed-heading">3. Bleed</h3>
            <p className="hint">
              Bleed is extra image around the trim. The printer uses this area
              when it cuts. The default is 0.125 in (3.175 mm).
            </p>
            <div className="pills" role="group" aria-label="Bleed presets">
              {BLEED_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="pill"
                  aria-pressed={Math.abs(bleedIn - preset.inches) < 0.0005}
                  onClick={() => setBleedIn(preset.inches)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="field">
              <label htmlFor="bleed-amount">Bleed amount ({unit})</label>
              <input
                id="bleed-amount"
                type="number"
                min={0}
                step={unit === "mm" ? 0.1 : 0.001}
                value={bleedInput}
                onChange={(event) => onBleedField(event.target.value)}
              />
            </div>
          </section>

          <section className="section" aria-labelledby="fill-heading">
            <h3 id="fill-heading">4. Image fit and bleed fill</h3>
            <fieldset className="radios">
              <legend className="sr-only">Image fit</legend>
              <label className="radio">
                <input
                  type="radio"
                  name="fit"
                  checked={fit === "cover"}
                  onChange={() => setFit("cover")}
                />
                <span>Fill the trim</span>
                <small>
                  The app scales the image to fill the trim. Extra image is
                  cropped.
                </small>
              </label>
              <label className="radio">
                <input
                  type="radio"
                  name="fit"
                  checked={fit === "stretch"}
                  onChange={() => setFit("stretch")}
                />
                <span>Stretch to the trim</span>
                <small>
                  The app maps the full image to the trim. The image can distort.
                </small>
              </label>
            </fieldset>
            <fieldset className="radios" style={{ marginTop: "0.7rem" }}>
              <legend className="sr-only">Bleed fill</legend>
              <label className="radio">
                <input
                  type="radio"
                  name="extend"
                  checked={extend === "mirror"}
                  onChange={() => setExtend("mirror")}
                />
                <span>Mirror edges</span>
                <small>
                  The app copies the edge of the image and flips it into the
                  bleed.
                </small>
              </label>
              <label className="radio">
                <input
                  type="radio"
                  name="extend"
                  checked={extend === "clamp"}
                  onChange={() => setExtend("clamp")}
                />
                <span>Repeat edge pixels</span>
                <small>
                  The app extends the last line of pixels into the bleed.
                </small>
              </label>
            </fieldset>
          </section>
        </form>

        <div className="stage-wrap">
          <section className="stage-card" aria-labelledby="preview-heading">
            <div className="stage-toolbar">
              <h2 className="panel-title" id="preview-heading">
                Preview
              </h2>
              <p className="legend">
                <span className="trim">
                  <i aria-hidden="true" />
                  Solid line: trim
                </span>
                <span className="bleed">
                  <i aria-hidden="true" />
                  Dashed line: bleed
                </span>
              </p>
            </div>
            <div className="stage" id="preview">
              {source && report ? (
                <div className="stage-frame">
                  <canvas ref={previewCanvasRef} aria-label="Bleed preview" />
                  {trimRect && previewLayout ? (
                    <svg
                      className="guides"
                      viewBox={viewBox}
                      aria-hidden="true"
                    >
                      <rect
                        x="0.5"
                        y="0.5"
                        width={Math.max(0, previewLayout.outW - 1)}
                        height={Math.max(0, previewLayout.outH - 1)}
                        fill="none"
                        stroke="#fff"
                        strokeWidth="5"
                        vectorEffect="non-scaling-stroke"
                      />
                      <rect
                        x="0.5"
                        y="0.5"
                        width={Math.max(0, previewLayout.outW - 1)}
                        height={Math.max(0, previewLayout.outH - 1)}
                        fill="none"
                        stroke="#5c5c5c"
                        strokeWidth="2"
                        strokeDasharray="8 6"
                        vectorEffect="non-scaling-stroke"
                      />
                      <rect
                        x={trimRect.x}
                        y={trimRect.y}
                        width={trimRect.w}
                        height={trimRect.h}
                        fill="none"
                        stroke="#fff"
                        strokeWidth="5"
                        vectorEffect="non-scaling-stroke"
                      />
                      <rect
                        x={trimRect.x}
                        y={trimRect.y}
                        width={trimRect.w}
                        height={trimRect.h}
                        fill="none"
                        stroke="#111111"
                        strokeWidth="2.5"
                        vectorEffect="non-scaling-stroke"
                      />
                      <CropMarks
                        x={trimRect.x}
                        y={trimRect.y}
                        w={trimRect.w}
                        h={trimRect.h}
                      />
                    </svg>
                  ) : null}
                </div>
              ) : (
                <div className="empty-stage">
                  <EmptyDiagram />
                  <p>Upload an image to see the preview with trim and bleed guides.</p>
                </div>
              )}
            </div>
          </section>

          <section
            className="stats-card"
            aria-labelledby="resolution-heading"
            aria-live="polite"
          >
            <div className="stage-toolbar">
              <h2 className="panel-title" id="resolution-heading">
                Resolution check
              </h2>
            </div>
            {report && source ? (
              <div className="stats">
                <p
                  className={`resolution-report tone-${dpiOffsetTone(report.trimDpi)}`}
                >
                  {formatDpi(report.trimDpi)} DPI at trim
                  {fit === "stretch"
                    ? ` (${formatDpi(report.trimDpiX)} × ${formatDpi(report.trimDpiY)})`
                    : ""}
                </p>
                <dl className="metrics">
                  <div className="metric">
                    <dt>Pixel size</dt>
                    <dd>
                      {source.width} × {source.height} px
                    </dd>
                    <span />
                  </div>
                  <div className="metric">
                    <dt>Trim print size</dt>
                    <dd>{formatSize(report.trimWidthIn, report.trimHeightIn, unit)}</dd>
                    <span />
                  </div>
                  <div className="metric">
                    <dt>Trim DPI</dt>
                    <dd>
                      {formatDpi(report.trimDpi)} DPI
                      {fit === "stretch"
                        ? ` (${formatDpi(report.trimDpiX)} × ${formatDpi(report.trimDpiY)})`
                        : ""}
                    </dd>
                    <span className={`badge ${report.trimBand}`}>
                      {bandLabel(report.trimBand)}
                    </span>
                  </div>
                  <div className="metric">
                    <dt>Full bleed size</dt>
                    <dd>
                      {formatSize(report.bleedWidthIn, report.bleedHeightIn, unit)}
                    </dd>
                    <span />
                  </div>
                  <div className="metric">
                    <dt>Bleed DPI</dt>
                    <dd>
                      {formatDpi(report.bleedDpi)} DPI
                      {fit === "stretch"
                        ? ` (${formatDpi(report.bleedDpiX)} × ${formatDpi(report.bleedDpiY)})`
                        : ""}
                    </dd>
                    <span className={`badge ${report.bleedBand}`}>
                      {bandLabel(report.bleedBand)}
                    </span>
                  </div>
                  <div className="metric">
                    <dt>Download pixels</dt>
                    <dd>
                      {report.outputWidthPx} × {report.outputHeightPx} px at{" "}
                      {formatDpi(report.outputDpi)} DPI
                    </dd>
                    <span />
                  </div>
                </dl>
                <div
                  className={`stamp ${report.printReady ? "yes" : "no"}`}
                  role="status"
                >
                  <strong>Print-ready</strong>
                  <b>{report.printReady ? "Yes" : "No"}</b>
                </div>
                <p className="status-copy">{bandDetail(report.trimBand)}</p>
                <p className="status-copy">
                  Pass is 300 DPI or more. Warning is 150 to 299 DPI. Fail is
                  less than 150 DPI. Print-ready uses the trim DPI.
                </p>
                <div className="actions">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => void onDownload()}
                    disabled={busy}
                  >
                    {busy ? "Preparing PNG…" : "Download PNG"}
                  </button>
                  <p className="footnote">
                    The download is the full bleed size. The guides are not in
                    the file.
                  </p>
                </div>
              </div>
            ) : (
              <div className="stats">
                <p className="status-copy">
                  Upload an image to see pixel size, print size, DPI, and a
                  print-ready result.
                </p>
                <p className="footnote">
                  Pass: 300 DPI or more. Warning: 150 to 299 DPI. Fail: less
                  than 150 DPI.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
      </main>
    </div>
  );
}

function CropMarks({
  x,
  y,
  w,
  h,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  const len = Math.max(12, Math.min(w, h) * 0.04);
  const gap = Math.max(4, len * 0.25);
  const marks = [
    { x1: x - gap - len, y1: y, x2: x - gap, y2: y },
    { x1: x, y1: y - gap - len, x2: x, y2: y - gap },
    { x1: x + w + gap, y1: y, x2: x + w + gap + len, y2: y },
    { x1: x + w, y1: y - gap - len, x2: x + w, y2: y - gap },
    { x1: x - gap - len, y1: y + h, x2: x - gap, y2: y + h },
    { x1: x, y1: y + h + gap, x2: x, y2: y + h + gap + len },
    { x1: x + w + gap, y1: y + h, x2: x + w + gap + len, y2: y + h },
    { x1: x + w, y1: y + h + gap, x2: x + w, y2: y + h + gap + len },
  ];
  return (
    <g>
      {marks.map((mark, index) => (
        <line
          key={`halo-${index}`}
          {...mark}
          stroke="#fff"
          strokeWidth="4"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {marks.map((mark, index) => (
        <line
          key={`mark-${index}`}
          {...mark}
          stroke="#111111"
          strokeWidth="1.75"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
}

function EmptyDiagram() {
  return (
    <svg viewBox="0 0 280 200" role="img" aria-label="Diagram of trim and bleed">
      <rect x="24" y="24" width="232" height="152" fill="#fff" stroke="#5c5c5c" strokeDasharray="6 4" />
      <rect x="48" y="44" width="184" height="112" fill="#e6e6e6" stroke="#111111" strokeWidth="2" />
      <text x="140" y="102" textAnchor="middle" fill="#111111" fontSize="13" fontFamily="Georgia, serif">
        Trim
      </text>
      <text x="140" y="18" textAnchor="middle" fill="#5c5c5c" fontSize="11" fontFamily="ui-monospace, monospace">
        Bleed
      </text>
    </svg>
  );
}
