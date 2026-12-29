import { Screen } from '../../components/UIComponent/UI'
import grad from '../../assets/grad.png'
import diamond from '../../assets/diamond.png'
import bench from '../../assets/315.png'
import './style.scss'

export function AboutMe() {

    return (
        <Screen title="About Me" back>
            <article className="information-entry">
                <div>
                    Hello! This page explains the reason for this website and a little bit about me.
                    My name is Labib Bashir-Choudhury, and I am a full stack developer with 3 years of experience.
                </div>
                <div>
                    The purpose of this website is to help users track their fitness journey, log exercises, and stay motivated.
                    I built this platform to provide a comprehensive and user-friendly fitness experience.
                </div>
                <div>
                    Qualification: I hold a Bachelor's degree in Software Engineering from Polytechnique Montreal.
                </div>
                <img className="profile-photo qualification-photo" src={grad} alt="Graduation portrait" />
                <div>
                    Gym: I have been lifting for around 10 years and benched 315 lbs this year in 2026, which is a big milestone that I have been chasing for 10 years.
                </div>
                <img className="profile-photo" src={bench} alt="Bench press" />
                <div>
                    Hobbies: League of Legends (I hit Diamond, top 4% in North America), Smash Bros, and building apps.
                </div>
                <img className="profile-photo" src={diamond} alt="Diamond rank" />
                <div>
                    I do not lift as heavy as before and do not spend as much time on video games anymore.
                    I am more focused on building applications and have regained my enjoyment in that process.
                </div>
            </article>
        </Screen>)

}
