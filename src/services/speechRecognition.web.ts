export const ExpoSpeechRecognitionModule = {
  async requestPermissionsAsync() {
    return {granted: false};
  },
  start() {},
  abort() {},
};

export function useSpeechRecognitionEvent() {}
