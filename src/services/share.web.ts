const Share = {
  async shareSingle() {
    throw new Error('Native sharing is unavailable on the web.');
  },
};

export const Social = {Whatsapp: 'whatsapp'};
export type ShareSingleOptions = Record<string, unknown>;
export default Share;
