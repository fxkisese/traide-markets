import LearningHub from '../university/LearningHub';

/** The NSE Hub's Academy tab: the Trading University curriculum, limited to the Kenyan-market tracks. */
export default function NSELearningHub({ tracks = ['nse', 'fund'] }) {
  return <LearningHub tracks={tracks} eyebrow="NSE Academy" />;
}
