import { Editor, type Tool } from "@csuite/canvas";
import type { ProjectStore } from "@csuite/document";
import { useEffect, useRef } from "react";
import classes from "./Canvas.module.css";

type CanvasProps = {
  store: ProjectStore;
  tool: Tool;
  onToolChange: (tool: Tool) => void;
};

export function Canvas({ store, tool, onToolChange }: CanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const toolChange = useRef(onToolChange);
  toolChange.current = onToolChange;

  useEffect(() => {
    const instance = new Editor(host.current!, store, { onToolChange: (next) => toolChange.current(next) });
    editor.current = instance;
    void instance.init();
    return () => {
      instance.destroy();
      editor.current = null;
    };
  }, [store]);

  useEffect(() => {
    editor.current?.setTool(tool);
  }, [tool]);

  return <div ref={host} className={classes.host} />;
}
