import TextBlock from './TextBlock';
import VideoBlock from './VideoBlock';
import ImageBlock from './ImageBlock';
import ChartBlock from './ChartBlock';
import CalloutBlock from './CalloutBlock';
import ExampleBlock from './ExampleBlock';
import TakeawaysBlock from './TakeawaysBlock';
import ApplyBlock from './ApplyBlock';
import MindMapBlock from './MindMapBlock';

export const BLOCK_COMPONENTS = {
  text: TextBlock, video: VideoBlock, image: ImageBlock, chart: ChartBlock,
  callout: CalloutBlock, example: ExampleBlock, takeaways: TakeawaysBlock, apply: ApplyBlock,
  mindmap: MindMapBlock,
};

/** A section's blocks, in order. onGo: navigation for "apply" blocks (omit in previews). */
export default function LessonBlocks({ blocks = [], onGo }) {
  return (
    <div className="space-y-4">
      {blocks.map((b, i) => {
        const C = BLOCK_COMPONENTS[b?.type];
        return C ? <C key={i} block={b} onGo={onGo} /> : null;
      })}
    </div>
  );
}
