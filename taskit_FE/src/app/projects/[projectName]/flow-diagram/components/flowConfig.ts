export type FlowShape =
  | "rectangle"
  | "rounded"
  | "terminator"
  | "ellipse"
  | "diamond"
  | "parallelogram"
  | "triangle"
  | "pentagon"
  | "hexagon"
  | "star"
  | "note"
  | "custom";

export type Point = [number, number];

function regularPolygon(sides: number, rotation = -90): string {
  return Array.from({ length: sides }, (_, i) => {
    const a = ((rotation + (360 / sides) * i) * Math.PI) / 180;
    return `${(50 + 49 * Math.cos(a)).toFixed(1)},${(50 + 49 * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

function starPolygon(): string {
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 49 : 20;
    const a = ((-90 + 36 * i) * Math.PI) / 180;
    return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

/** Shapes drawn as an SVG polygon in a 0-100 box. Everything else uses CSS borders. */
export const SHAPE_POLYGONS: Partial<Record<FlowShape, string>> = {
  diamond: "50,1 99,50 50,99 1,50",
  parallelogram: "14,1 99,1 86,99 1,99",
  triangle: "50,2 98,98 2,98",
  pentagon: regularPolygon(5),
  hexagon: "25,2 75,2 99,50 75,98 25,98 1,50",
  star: starPolygon(),
};

export function pointsToString(points: Point[]): string {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

export const SHAPES: {
  id: FlowShape;
  label: string;
  width: number;
  height: number;
}[] = [
  { id: "rounded", label: "Step", width: 170, height: 60 },
  { id: "rectangle", label: "Process", width: 170, height: 60 },
  { id: "terminator", label: "Start / End", width: 150, height: 56 },
  { id: "diamond", label: "Decision", width: 170, height: 110 },
  { id: "parallelogram", label: "Input / Output", width: 190, height: 60 },
  { id: "ellipse", label: "Connector", width: 120, height: 80 },
  { id: "triangle", label: "Triangle", width: 150, height: 120 },
  { id: "pentagon", label: "Pentagon", width: 140, height: 134 },
  { id: "hexagon", label: "Hexagon", width: 170, height: 100 },
  { id: "star", label: "Star", width: 140, height: 140 },
  { id: "note", label: "Note", width: 170, height: 100 },
];

export const COLORS: { id: string; value: string | null }[] = [
  { id: "default", value: null },
  { id: "blue", value: "#3b82f6" },
  { id: "green", value: "#22c55e" },
  { id: "amber", value: "#f59e0b" },
  { id: "red", value: "#ef4444" },
  { id: "purple", value: "#a855f7" },
];

export type EdgePathType = "bezier" | "smoothstep" | "step" | "straight";

export const PATH_TYPES: { id: EdgePathType; label: string }[] = [
  { id: "smoothstep", label: "Rounded" },
  { id: "step", label: "Elbow" },
  { id: "bezier", label: "Curve" },
  { id: "straight", label: "Straight" },
];

export interface FlowEdgeData {
  label?: string;
  pathType?: EdgePathType;
  dashed?: boolean;
  color?: string | null;
  [key: string]: unknown;
}

export const GRID_SIZE = 16;
