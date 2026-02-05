"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Difficulty = "beginner" | "intermediate" | "expert";
type GameState = "playing" | "won" | "lost";
type CellState = "hidden" | "revealed" | "flagged";

interface Cell {
  value: number; // -1: mine, 0-8: adjacent mines count
  state: CellState;
}

const DIFFICULTIES: Record<
  Difficulty,
  { rows: number; cols: number; mines: number; label: string }
> = {
  beginner: { rows: 9, cols: 9, mines: 10, label: "초급" },
  intermediate: { rows: 16, cols: 16, mines: 40, label: "중급" },
  expert: { rows: 16, cols: 30, mines: 99, label: "고급" },
};

export default function Minesweeper() {
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [board, setBoard] = useState<Cell[][]>([]);
  const [gameState, setGameState] = useState<GameState>("playing");
  const [flagCount, setFlagCount] = useState(0);
  const [timer, setTimer] = useState(0);
  const [isFirstClick, setIsFirstClick] = useState(true);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const { rows, cols, mines } = DIFFICULTIES[difficulty];

  // Initialize empty board
  const initBoard = useCallback(() => {
    const newBoard: Cell[][] = Array(rows)
      .fill(null)
      .map(() =>
        Array(cols)
          .fill(null)
          .map(() => ({ value: 0, state: "hidden" as CellState }))
      );
    setBoard(newBoard);
    setGameState("playing");
    setFlagCount(0);
    setTimer(0);
    setIsFirstClick(true);
    setIsTimerRunning(false);
  }, [rows, cols]);

  // Place mines after first click
  const placeMines = (
    currentBoard: Cell[][],
    excludeRow: number,
    excludeCol: number
  ) => {
    const newBoard = currentBoard.map((row) =>
      row.map((cell) => ({ ...cell }))
    );
    let minesPlaced = 0;

    while (minesPlaced < mines) {
      const r = Math.floor(Math.random() * rows);
      const c = Math.floor(Math.random() * cols);

      // Don't place mine on first clicked cell or adjacent cells
      const isExcluded =
        Math.abs(r - excludeRow) <= 1 && Math.abs(c - excludeCol) <= 1;

      if (newBoard[r][c].value !== -1 && !isExcluded) {
        newBoard[r][c].value = -1;
        minesPlaced++;
      }
    }

    // Calculate adjacent mine counts
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (newBoard[r][c].value === -1) continue;

        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (
              nr >= 0 &&
              nr < rows &&
              nc >= 0 &&
              nc < cols &&
              newBoard[nr][nc].value === -1
            ) {
              count++;
            }
          }
        }
        newBoard[r][c].value = count;
      }
    }

    return newBoard;
  };

  // Reveal cell and adjacent empty cells
  const revealCell = (currentBoard: Cell[][], row: number, col: number) => {
    if (
      row < 0 ||
      row >= rows ||
      col < 0 ||
      col >= cols ||
      currentBoard[row][col].state !== "hidden"
    ) {
      return;
    }

    currentBoard[row][col].state = "revealed";

    // If empty cell, reveal adjacent cells
    if (currentBoard[row][col].value === 0) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          revealCell(currentBoard, row + dr, col + dc);
        }
      }
    }
  };

  // Check win condition
  const checkWin = (currentBoard: Cell[][]) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = currentBoard[r][c];
        if (cell.value !== -1 && cell.state !== "revealed") {
          return false;
        }
      }
    }
    return true;
  };

  // Handle left click
  const handleClick = (row: number, col: number) => {
    if (gameState !== "playing" || board[row][col].state === "flagged") return;

    let currentBoard = board.map((r) => r.map((c) => ({ ...c })));

    if (isFirstClick) {
      currentBoard = placeMines(currentBoard, row, col);
      setIsFirstClick(false);
      setIsTimerRunning(true);
    }

    if (currentBoard[row][col].state === "revealed") return;

    if (currentBoard[row][col].value === -1) {
      // Hit a mine - game over
      currentBoard[row][col].state = "revealed";
      // Reveal all mines
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (currentBoard[r][c].value === -1) {
            currentBoard[r][c].state = "revealed";
          }
        }
      }
      setBoard(currentBoard);
      setGameState("lost");
      setIsTimerRunning(false);
      return;
    }

    revealCell(currentBoard, row, col);
    setBoard(currentBoard);

    if (checkWin(currentBoard)) {
      setGameState("won");
      setIsTimerRunning(false);
    }
  };

  // Handle right click (flag)
  const handleRightClick = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault();
    if (gameState !== "playing" || board[row][col].state === "revealed") return;

    const newBoard = board.map((r) => r.map((c) => ({ ...c })));
    if (newBoard[row][col].state === "flagged") {
      newBoard[row][col].state = "hidden";
      setFlagCount(flagCount - 1);
    } else {
      newBoard[row][col].state = "flagged";
      setFlagCount(flagCount + 1);
    }
    setBoard(newBoard);
  };

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setTimer((t) => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  // Initialize board on mount and difficulty change
  useEffect(() => {
    initBoard();
  }, [initBoard]);

  // Get cell display
  const getCellContent = (cell: Cell) => {
    if (cell.state === "flagged") return "🚩";
    if (cell.state === "hidden") return "";
    if (cell.value === -1) return "💣";
    if (cell.value === 0) return "";
    return cell.value;
  };

  const getCellColor = (cell: Cell) => {
    if (cell.state !== "revealed" || cell.value <= 0) return "";
    const colors: Record<number, string> = {
      1: "text-blue-600",
      2: "text-green-600",
      3: "text-red-600",
      4: "text-purple-800",
      5: "text-amber-800",
      6: "text-cyan-600",
      7: "text-black",
      8: "text-gray-600",
    };
    return colors[cell.value] || "";
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-800 py-8 px-4">
      <Card className="max-w-fit mx-auto">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">💣 지뢰찾기</CardTitle>
          <div className="flex justify-center gap-2 mt-4">
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((diff) => (
              <Button
                key={diff}
                variant={difficulty === diff ? "default" : "outline"}
                size="sm"
                onClick={() => setDifficulty(diff)}
              >
                {DIFFICULTIES[diff].label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {/* Game info bar */}
          <div className="flex justify-between items-center mb-4 px-2">
            <Badge variant="secondary" className="text-lg px-3 py-1">
              🚩 {mines - flagCount}
            </Badge>
            <Button onClick={initBoard} size="sm" variant="outline">
              {gameState === "playing"
                ? "🙂"
                : gameState === "won"
                  ? "😎"
                  : "😵"}{" "}
              새 게임
            </Button>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              ⏱️ {timer}
            </Badge>
          </div>

          {/* Game status */}
          {gameState !== "playing" && (
            <div className="text-center mb-4">
              <Badge
                variant={gameState === "won" ? "default" : "destructive"}
                className="text-lg px-4 py-2"
              >
                {gameState === "won" ? "🎉 승리!" : "💥 게임 오버!"}
              </Badge>
            </div>
          )}

          {/* Game board */}
          <div
            className="grid gap-0.5 mx-auto w-fit border-2 border-slate-400 p-1 rounded bg-slate-300 dark:bg-slate-700"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            }}
          >
            {board.map((row, rowIdx) =>
              row.map((cell, colIdx) => (
                <button
                  key={`${rowIdx}-${colIdx}`}
                  className={`
                    w-7 h-7 text-sm font-bold flex items-center justify-center
                    border border-slate-400 transition-colors
                    ${
                      cell.state === "revealed"
                        ? "bg-slate-100 dark:bg-slate-600"
                        : "bg-slate-200 dark:bg-slate-500 hover:bg-slate-300 dark:hover:bg-slate-400"
                    }
                    ${cell.state === "revealed" && cell.value === -1 ? "bg-red-300 dark:bg-red-700" : ""}
                    ${getCellColor(cell)}
                  `}
                  onClick={() => handleClick(rowIdx, colIdx)}
                  onContextMenu={(e) => handleRightClick(e, rowIdx, colIdx)}
                  disabled={gameState !== "playing"}
                >
                  {getCellContent(cell)}
                </button>
              ))
            )}
          </div>

          {/* Instructions */}
          <p className="text-center text-sm text-muted-foreground mt-4">
            왼쪽 클릭: 셀 열기 | 오른쪽 클릭: 깃발 표시
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
