import { Screen } from '../../components/UIComponent/UI'
import './style.scss'
import addLog from '../../assets/addLog.png'
import createAI from '../../assets/createAI.png'
import doneAI from '../../assets/doneAI.png'


export function AboutFeature() {
    return (
        <Screen title="About the Features of this Application" back>
            <article className="information-entry">
                <div>
                   You can create logs of your workout, which can be any exercises. You can also put notes on the exercises yourself.
                </div>
                 <img className="profile-photo" src={addLog} alt="add-log" />
                 <div>    
                    You can also create a log just with natural language using an AI feature implemented.
                 </div>
                 <div className="image-container">
                 <img src={createAI} alt="create-ai"/>
                 <img src={doneAI} alt = "log was created"/>
                 </div>
                 <div>You can follow other users to be able to see them on your feed</div>
                 <div> You can message other users.</div>
                 <div> You can add a profile picture, put your stats and etc.</div>
                 <div> this page is not completed and there are other features in the application that are already built or will be built.</div>
            </article> 
        </Screen>)
}