import os
from ament_index_python.packages import get_package_share_directory

from launch import LaunchDescription
from launch.actions import IncludeLaunchDescription
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch_ros.actions import Node


def generate_launch_description():

    # Include the sllidar_ros2 launch file.
    # Pin serial_port to the /dev/rplidar udev symlink instead of the upstream
    # default /dev/ttyUSB0: ttyUSB numbering is assigned in USB enumeration order
    # and is non-deterministic across reboots, so ttyUSB0 can be the Kobuki base.
    # /dev/rplidar always follows the lidar by serial number.
    sllidar_launch = IncludeLaunchDescription(
        PythonLaunchDescriptionSource(
            os.path.join(get_package_share_directory(
                'sllidar_ros2'), 'launch', 'sllidar_c1_launch.py')
        ),
        launch_arguments={'serial_port': '/dev/rplidar'}.items()
    )

    # NOTE: base_link -> laser is NOT published here any more. It now lives in
    # the robot description (augs_bringup/urdf/kobuki_augs.urdf.xacro) as
    # laser_joint, published by robot_state_publisher in the bringup container.
    #
    # The values that used to be hardcoded here (x=0, z=0.1) were wrong by
    # 57 mm and 343 mm respectively; keeping the mount geometry in the URDF
    # alongside the rest of the robot is what makes that checkable.

    # Foxglove bridge. Raw camera images (~130 Mbit/s) saturate the Pi's Wi-Fi
    # and take SSH down with them, so only the compressed versions are offered.
    # The smaller send buffer (default 10 MB) drops late messages sooner instead
    # of queueing seconds of stale data on a slow link.
    foxglove_bridge = Node(
        package='foxglove_bridge',
        executable='foxglove_bridge',
        name='foxglove_bridge',
        output='screen',
        parameters=[{
            'topic_whitelist': [r'^(?!/camera/.*/image(_rect)?_raw$).*'],
            'send_buffer_limit': 2000000,
        }]
    )

    ld = LaunchDescription()

    ld.add_action(sllidar_launch)
    ld.add_action(foxglove_bridge)

    return ld
