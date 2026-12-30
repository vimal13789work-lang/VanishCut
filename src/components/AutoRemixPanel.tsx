import React, { useState, useRef } from 'react';
import {
  Wand2,
  Shuffle,
  Lock,
  Unlock,
  Grid2X2,
  FileJson,
  Upload,
  Camera,
  Sliders,
  Check,
  Loader2,
  Package,
  BookmarkPlus,
  Sparkles,
} from 'lucide-react';
import {
  AutoModifierConfig,
  DEFAULT_DOMAIN_LOCKS,
  DomainLockConfig,
  SeedMatrixTile,
  STYLE_GENOMES,
  StyleGenomeId,
  parsePipelinePlan,
  serializePipelinePlan,
} from '../utils/autoVideoModifier';
import { FrameTelemetry } from '../utils/autoVideoAnalyzer';
import { EditorOperation } from '../utils/automationPipeline';

interface AutoRemixPanelProps {
  hasVideo: boolean;
  onAutoFixVideo: () => FrameTelemetry | null;
  onApplyGenomeSeed: (config: AutoModifierConfig) => {
    seed: number;
    appliedLog: string[];
    operations: EditorOperation[];
  };
  onRunLuckyDownload: (config: AutoModifierConfig) => Promise<void>;
  onRunBatchZipExport: (config: AutoModifierConfig, count: number) => Promise<void>;
  onGenerateSeedMatrix: (
    genomeId: StyleGenomeId,
    intensityBudget: number,
    locks: DomainLockConfig,
    seeds: number[]
  ) => SeedMatrixTile[];
  onApplySeedTile: (tile: SeedMatrixTile) => void;
  onImportPlanOperations: (ops: EditorOperation[], seed: number) => void;
  onExtractSharpestCover: () => Promise<void>;
  onPromoteCurrentAsMacro: (name: string, description: string) => void;
}

const DOMAIN_LOCK_OPTIONS: Array<{ key: keyof DomainLockConfig; label: string }> = [
  { key: 'lockWatermarks', label: 'Watermarks' },
  { key: 'lockCrop', label: 'Crop' },
  { key: 'lockColorGrade', label: 'Color' },
  { key: 'lockVisualFx', label: 'Lens FX' },
  { key: 'lockAudio', label: 'Audio' },
  { key: 'lockText', label: 'Text' },
  { key: 'lockStickers', label: 'Stickers' },
  { key: 'lockVideoLayers', label: 'PiP' },
  { key: 'lockTransform', label: 'Speed/Trim' },
];

export const AutoRemixPanel: React.FC<AutoRemixPanelProps> = ({
  hasVideo,
  onAutoFixVideo,
  onApplyGenomeSeed,
  onRunLuckyDownload,
  onRunBatchZipExport,
  onGenerateSeedMatrix,
  onApplySeedTile,
  onImportPlanOperations,
  onExtractSharpestCover,
  onPromoteCurrentAsMacro,
}) => {
  const [genomeId, setGenomeId] = useState<StyleGenomeId>('balanced_studio');
  const [intensityBudget, setIntensityBudget] = useState<number>(65);
  const [seed, setSeed] = useState<number>(() => Math.floor(10000 + Math.random() * 89999));
  const [locks, setLocks] = useState<DomainLockConfig>(DEFAULT_DOMAIN_LOCKS);
  const [lastTelemetry, setLastTelemetry] = useState<FrameTelemetry | null>(null);
  const [lastLog, setLastLog] = useState<string[]>([]);
  const [lastOps, setLastOps] = useState<EditorOperation[]>([]);
  const [matrixTiles, setMatrixTiles] = useState<SeedMatrixTile[]>([]);
  const [selectedTileSeed, setSelectedTileSeed] = useState<number | null>(null);
  const [batchCount, setBatchCount] = useState<number>(3);
  const [isExportingAction, setIsExportingAction] = useState<boolean>(false);
  const [isCoverBusy, setIsCoverBusy] = useState<boolean>(false);
  const [savedMacroNotice, setSavedMacroNotice] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const planFileInputRef = useRef<HTMLInputElement>(null);

  const handleSelectGenome = (nextId: StyleGenomeId) => {
    setGenomeId(nextId);
    setIntensityBudget(STYLE_GENOMES[nextId].defaultIntensityBudget);
  };

  const toggleLock = (key: keyof DomainLockConfig) => {
    setLocks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const currentConfig = (overrideSeed?: number): AutoModifierConfig => ({
    seed: overrideSeed ?? seed,
    genomeId,
    intensityBudget,
    locks,
    telemetry: lastTelemetry ?? undefined,
  });

  const handleSmartFix = () => {
    const telemetry = onAutoFixVideo();
    if (telemetry) {
      setLastTelemetry(telemetry);
      setLastLog([
        `Balanced exposure (${telemetry.exposureAdjust >= 0 ? '+' : ''}${telemetry.exposureAdjust}) & temp (${telemetry.temperatureAdjust})`,
        telemetry.letterboxBars.hasBars ? 'Auto-trimmed dark letterbox edges' : 'Checked border edges clean',
        `Scanned ${telemetry.cornerSignals.filter((c) => c.likelyWatermark).length} corner watermark signal(s)`,
      ]);
    }
  };

  const handleRandomizeApply = () => {
    const nextSeed = Math.floor(10000 + Math.random() * 89999);
    setSeed(nextSeed);
    const res = onApplyGenomeSeed(currentConfig(nextSeed));
    setLastLog(res.appliedLog);
    setLastOps(res.operations);
    setSelectedTileSeed(nextSeed);
  };

  const handleBuildMatrix = () => {
    const base = Math.floor(10000 + Math.random() * 80000);
    const seeds = [base, base + 137, base + 509, base + 991];
    const tiles = onGenerateSeedMatrix(genomeId, intensityBudget, locks, seeds);
    setMatrixTiles(tiles);
    setSelectedTileSeed(null);
  };

  const handlePickTile = (tile: SeedMatrixTile) => {
    setSeed(tile.seed);
    setLastLog(tile.appliedLog);
    setLastOps(tile.operations);
    setSelectedTileSeed(tile.seed);
    onApplySeedTile(tile);
  };

  const handleLuckyDownload = async () => {
    if (!hasVideo || isExportingAction) return;
    const nextSeed = Math.floor(10000 + Math.random() * 89999);
    setSeed(nextSeed);
    setIsExportingAction(true);
    try {
      await onRunLuckyDownload(currentConfig(nextSeed));
    } finally {
      setIsExportingAction(false);
    }
  };

  const handleBatchDownload = async () => {
    if (!hasVideo || isExportingAction) return;
    setIsExportingAction(true);
    try {
      await onRunBatchZipExport(currentConfig(), batchCount);
    } finally {
      setIsExportingAction(false);
    }
  };

  const handleExportPlanJson = () => {
    const opsToSave =
      lastOps.length > 0
        ? lastOps
        : onApplyGenomeSeed(currentConfig()).operations;
    const json = serializePipelinePlan({
      schemaVersion: 1,
      genomeId,
      seed,
      intensityBudget,
      operations: opsToSave,
      createdAt: Date.now(),
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vanishcut_${genomeId}_seed${seed}_plan.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleImportPlanFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parsePipelinePlan(text);
      setGenomeId(parsed.genomeId);
      setSeed(parsed.seed);
      setIntensityBudget(parsed.intensityBudget);
      setLastOps(parsed.operations);
      onImportPlanOperations(parsed.operations, parsed.seed);
    } catch {
      setImportError('Invalid sequence JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCoverExtract = async () => {
    if (!hasVideo || isCoverBusy) return;
    setIsCoverBusy(true);
    try {
      await onExtractSharpestCover();
    } finally {
      setIsCoverBusy(false);
    }
  };

  const handleSaveAsMacro = () => {
    onPromoteCurrentAsMacro(
      `${STYLE_GENOMES[genomeId].name} #${seed}`,
      `Automated genome remix (${intensityBudget}% intensity)`
    );
    setSavedMacroNotice(true);
    setTimeout(() => setSavedMacroNotice(false), 1800);
  };

  return (
    <div className="space-y-4 text-neutral-200">
      {/* Header & Smart Auto-Fix */}
      <div className="p-3.5 rounded-xl border border-neutral-800 bg-neutral-900/70 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">AutoVideoModifier Studio</h3>
            <p className="text-xs text-neutral-400">
              Style genomes, conflict guardrails, 4-seed matrix preview, and batch export
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-neutral-400 shrink-0">
            Seed {seed}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            onClick={handleSmartFix}
            disabled={!hasVideo}
            className="min-h-[44px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Auto-Fix Video
          </button>

          <button
            onClick={handleRandomizeApply}
            disabled={!hasVideo}
            className="min-h-[44px] px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Shuffle className="w-4 h-4" />
            Randomize & Apply
          </button>
        </div>

        {lastTelemetry && (
          <div className="pt-2 border-t border-neutral-800 text-[11px] text-neutral-400 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
            <span>Luma {lastTelemetry.avgLuma}</span>
            <span>Contrast {lastTelemetry.contrastSpan}</span>
            <span>Sharpness {lastTelemetry.sharpnessScore}</span>
            <span>
              Corners flagged {lastTelemetry.cornerSignals.filter((c) => c.likelyWatermark).length}
            </span>
          </div>
        )}
      </div>

      {/* Style Genome Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-neutral-200">Style Genome</span>
          <span className="text-neutral-400 font-mono tabular-nums">
            Intensity {intensityBudget}%
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {Object.values(STYLE_GENOMES).map((g) => {
            const active = genomeId === g.id;
            return (
              <button
                key={g.id}
                onClick={() => handleSelectGenome(g.id)}
                className={`p-2.5 rounded-lg border text-left transition-colors min-h-[54px] ${
                  active
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <div className="text-xs font-semibold truncate">{g.name}</div>
                <div className="text-[11px] text-neutral-400 line-clamp-1 mt-0.5">
                  {g.tagline}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-1">
          <label className="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
            <span className="flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5" />
              Distortion & Effect Budget Governor
            </span>
            <span className="font-mono tabular-nums text-neutral-200">{intensityBudget}%</span>
          </label>
          <input
            type="range"
            min={30}
            max={100}
            value={intensityBudget}
            onChange={(e) => setIntensityBudget(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </div>
      </div>

      {/* Domain Lock / Pin Matrix */}
      <div className="space-y-2 pt-2 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-neutral-200">Lock Domains From Randomizing</span>
          <button
            onClick={() => setLocks(DEFAULT_DOMAIN_LOCKS)}
            className="text-[11px] text-neutral-400 hover:text-white underline"
          >
            Unlock All
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {DOMAIN_LOCK_OPTIONS.map((opt) => {
            const locked = locks[opt.key];
            return (
              <button
                key={opt.key}
                onClick={() => toggleLock(opt.key)}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-between gap-1 transition-colors ${
                  locked
                    ? 'bg-amber-950/50 border-amber-500/60 text-amber-200'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {locked ? <Lock className="w-3 h-3 shrink-0" /> : <Unlock className="w-3 h-3 shrink-0 opacity-60" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Seed Visual Matrix Preview */}
      <div className="space-y-2 pt-2 border-t border-neutral-800">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-neutral-200">4-Seed Live Preview Matrix</span>
          <button
            onClick={handleBuildMatrix}
            disabled={!hasVideo}
            className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Grid2X2 className="w-3.5 h-3.5" />
            Preview 4 Seeds
          </button>
        </div>

        {matrixTiles.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {matrixTiles.map((tile) => {
              const isSelected = selectedTileSeed === tile.seed;
              return (
                <button
                  key={tile.seed}
                  onClick={() => handlePickTile(tile)}
                  className={`rounded-lg overflow-hidden border text-left transition-all ${
                    isSelected
                      ? 'border-indigo-500 ring-1 ring-indigo-500'
                      : 'border-neutral-800 hover:border-neutral-600'
                  }`}
                >
                  {tile.thumbnailUrl ? (
                    <img
                      src={tile.thumbnailUrl}
                      alt={`Seed ${tile.seed}`}
                      className="w-full h-20 object-cover bg-black"
                    />
                  ) : (
                    <div className="w-full h-20 bg-neutral-900 flex items-center justify-center text-[11px] text-neutral-500">
                      Preview Frame
                    </div>
                  )}
                  <div className="px-2 py-1.5 bg-neutral-900/90 flex items-center justify-between text-[11px]">
                    <span className="font-mono tabular-nums text-neutral-200">Seed {tile.seed}</span>
                    <span className="text-neutral-400 tabular-nums">{tile.operations.length} ops</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Auto-Execute & Batch Zip Export */}
      <div className="space-y-2 pt-2 border-t border-neutral-800">
        <button
          onClick={handleLuckyDownload}
          disabled={!hasVideo || isExportingAction}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
        >
          {isExportingAction ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Wand2 className="w-4 h-4" />
          )}
          Lucky Auto-Remix & Download
        </button>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-neutral-900 border border-neutral-800 rounded-lg p-1 text-xs">
            {[2, 3, 5].map((cnt) => (
              <button
                key={cnt}
                onClick={() => setBatchCount(cnt)}
                className={`px-2.5 py-1.5 rounded-md font-mono tabular-nums font-semibold ${
                  batchCount === cnt
                    ? 'bg-neutral-700 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {cnt}x
              </button>
            ))}
          </div>

          <button
            onClick={handleBatchDownload}
            disabled={!hasVideo || isExportingAction}
            className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Package className="w-4 h-4" />
            Export {batchCount}x Remix Zip Pack
          </button>
        </div>
      </div>

      {/* Utilities: Sharpest Thumbnail, Macro Save, JSON Sequence Export/Import */}
      <div className="pt-2 border-t border-neutral-800 grid grid-cols-2 gap-2">
        <button
          onClick={handleCoverExtract}
          disabled={!hasVideo || isCoverBusy}
          className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 flex items-center justify-center gap-1.5 disabled:opacity-40"
        >
          {isCoverBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          Best Cover PNG
        </button>

        <button
          onClick={handleSaveAsMacro}
          disabled={!hasVideo}
          className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 flex items-center justify-center gap-1.5 disabled:opacity-40"
        >
          {savedMacroNotice ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
          {savedMacroNotice ? 'Saved Macro' : 'Save as Macro'}
        </button>

        <button
          onClick={handleExportPlanJson}
          className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 flex items-center justify-center gap-1.5"
        >
          <FileJson className="w-3.5 h-3.5" />
          Export Plan JSON
        </button>

        <button
          onClick={() => planFileInputRef.current?.click()}
          className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 flex items-center justify-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5" />
          Import Plan JSON
        </button>
        <input
          ref={planFileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleImportPlanFile}
        />
      </div>

      {importError && (
        <p className="text-xs text-rose-400">{importError}</p>
      )}

      {/* Last Execution Log */}
      {lastLog.length > 0 && (
        <div className="pt-2 border-t border-neutral-800 space-y-1">
          <div className="text-[11px] font-semibold text-neutral-400">Applied Steps</div>
          <ul className="space-y-0.5 text-[11px] text-neutral-300">
            {lastLog.slice(0, 6).map((line, i) => (
              <li key={i} className="truncate">
                {i + 1}. {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
