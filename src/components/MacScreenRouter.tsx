import { Show } from 'solid-js';
import type { DeskTrophies } from '../lib/careerProfile';
import type { SharedScorePayload } from '../lib/share/scoreLink';
import type { CameraMode, GameMode, LanguageId, SetupId } from '../types/setup';
import { MacIdleScreen } from './MacIdleScreen';
import { MacLoginScreen } from './MacLoginScreen';
import { ReviewWorkbench } from './review/ReviewWorkbench';
import { SharedScorecardView } from './review/SharedScorecardView';

export interface MacScreenRouterProps {
  cameraMode: CameraMode;
  screenAwake: boolean;
  setup: SetupId;
  language: LanguageId;
  gameMode: GameMode;
  reviewerName: string;
  resolvedReviewerName: string;
  needsLogin: boolean;
  sharedScore: SharedScorePayload | null;
  onUnlock: (rawName: string) => void;
  onBackToDesk: () => void;
  onTypeKey: () => void;
  onPlaySharedChallenge: (mode: GameMode, language?: LanguageId) => void;
  onExitSharedScore: () => void;
  onAlertStateChange: (alert: boolean) => void;
  onBossModeChange: (boss: boolean) => void;
  onTrophiesUpdated: (trophies: DeskTrophies) => void;
}

export function MacScreenRouter(props: MacScreenRouterProps) {
  return (
    <Show
      when={props.cameraMode === 'focus' && props.screenAwake}
      fallback={<MacIdleScreen setup={props.setup} reviewerName={props.reviewerName} />}
    >
      <Show
        when={props.sharedScore}
        fallback={
          <Show
            when={!props.needsLogin}
            fallback={
              <MacLoginScreen
                setup={props.setup}
                language={props.language}
                gameMode={props.gameMode}
                initialName={props.reviewerName}
                onUnlock={(name) => props.onUnlock(name)}
                onBackToDesk={() => props.onBackToDesk()}
                onTypeKey={() => props.onTypeKey()}
              />
            }
          >
            <ReviewWorkbench
              setup={props.setup}
              language={props.language}
              gameMode={props.gameMode}
              reviewerName={props.resolvedReviewerName}
              onBackToDesk={() => props.onBackToDesk()}
              onAlertStateChange={(alert) => props.onAlertStateChange(alert)}
              onBossModeChange={(boss) => props.onBossModeChange(boss)}
              onTrophiesUpdated={(trophies) => props.onTrophiesUpdated(trophies)}
            />
          </Show>
        }
      >
        {(shared) => (
          <SharedScorecardView
            setup={props.setup}
            shared={shared()}
            onPlayChallenge={(mode, lang) => props.onPlaySharedChallenge(mode, lang)}
            onBackToDesk={() => props.onExitSharedScore()}
          />
        )}
      </Show>
    </Show>
  );
}
