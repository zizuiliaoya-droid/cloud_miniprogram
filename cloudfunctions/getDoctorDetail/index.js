const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { doctorId } = event

  try {
    const doctorRes = await db.collection('doctors').doc(doctorId).get()
    const doctor = doctorRes.data

    // 查询关联医馆
    let clinics = []
    if (doctor.clinicIds && doctor.clinicIds.length > 0) {
      const clinicRes = await db.collection('clinics')
        .where({ _id: _.in(doctor.clinicIds) })
        .get()
      clinics = clinicRes.data
    }

    // 如果医生没有关联任何医馆，自动关联所有医馆并更新数据库
    if (clinics.length === 0) {
      const allClinicsRes = await db.collection('clinics').get()
      if (allClinicsRes.data.length > 0) {
        clinics = allClinicsRes.data
        const clinicIds = clinics.map(c => c._id)
        // 自动更新医生记录，关联所有医馆
        await db.collection('doctors').doc(doctorId).update({
          data: { clinicIds }
        })
        doctor.clinicIds = clinicIds
        console.log('[getDoctorDetail] 自动关联医馆:', clinicIds)
      }
    }

    return {
      code: 0,
      doctor,
      clinics
    }
  } catch (err) {
    console.error('获取专家详情失败:', err)
    return { code: -1, msg: '获取专家详情失败' }
  }
}