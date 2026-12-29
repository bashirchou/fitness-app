import { Screen } from '../../components/UIComponent/UI'
import './style.scss'

export function AboutApp() {
    return (
        <Screen title="About App" back>
            <article className="information-entry">
                <div>
                    This app uses react frontend, nodejs backend and postgresql database. The initial form of this was done by a developer (me). Designs were made by me using figma and then where fed to the AI to create other pages following my styles. The developpement of this appplicaiton was AI assisted. The goal of this applicaiton is to understand everything that comes with deploying a full stack application and hosting it. It is also a good exercise to understand AI code and AI assisted coding. I still code portions of this application, this is not purely vibe coded.
                </div>
            </article>
        </Screen>)
}